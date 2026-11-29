/**
 * Turns what Anchor's Borsh coders decode into this folder's data model,
 * driven by the IDL so no account or event is converted by hand:
 *
 * - u64 / u128 → bigint (amounts, masks, ids)
 * - i64 and smaller ints → number (unix seconds, durations, bps, codes)
 * - pubkey → base58 string
 * - field names → camelCase ("paused_until" → "pausedUntil")
 * - enums without fields → a string literal ("Queued" → "queued")
 * - enums with fields → { kind, ...fields } (ConfigAction)
 *
 * Pure (no Anchor import), so it runs under Node's test runner.
 */

export type IdlType =
  | string
  | { vec: IdlType }
  | { array: [IdlType, number] }
  | { option: IdlType }
  | { defined: { name: string } };

type IdlField = { name: string; type: IdlType };

export type IdlTypeDef = {
  name: string;
  type:
    | { kind: "struct"; fields?: IdlField[] }
    | {
        kind: "enum";
        variants: { name: string; fields?: IdlField[] }[];
      };
};

export type IdlLike = { types?: IdlTypeDef[] };

/** "paused_until" → "pausedUntil"; "AutoTrip" → "autoTrip". */
export function camel(name: string): string {
  const parts = name.split("_");
  return parts
    .map((p, i) =>
      i === 0
        ? p.charAt(0).toLowerCase() + p.slice(1)
        : p.charAt(0).toUpperCase() + p.slice(1),
    )
    .join("");
}

type BnLike = { toString(base?: number): string; toArrayLike: unknown };
type KeyLike = { toBase58(): string };

const isBn = (v: unknown): v is BnLike =>
  typeof v === "object" && v !== null && "toArrayLike" in v;
const isKey = (v: unknown): v is KeyLike =>
  typeof v === "object" && v !== null && "toBase58" in v;

const BIG = new Set(["u64", "u128"]);
const SMALL = new Set(["u8", "u16", "u32", "i8", "i16", "i32", "i64"]);

/** Reads a field whether the coder kept the IDL's name or camelCased it. */
function field(value: Record<string, unknown>, name: string): unknown {
  return name in value ? value[name] : value[camel(name)];
}

export function fromIdl(value: unknown, type: IdlType, idl: IdlLike): unknown {
  if (typeof type === "string") {
    if (BIG.has(type)) {
      return isBn(value) ? BigInt(value.toString()) : BigInt(value as number);
    }
    if (SMALL.has(type)) {
      return isBn(value) ? Number(value.toString()) : (value as number);
    }
    if (type === "pubkey") return isKey(value) ? value.toBase58() : value;
    return value; // bool, string, bytes
  }
  if ("vec" in type) {
    return (value as unknown[]).map((v) => fromIdl(v, type.vec, idl));
  }
  if ("array" in type) {
    return (value as unknown[]).map((v) => fromIdl(v, type.array[0], idl));
  }
  if ("option" in type) {
    return value === null || value === undefined
      ? null
      : fromIdl(value, type.option, idl);
  }
  return fromDefined(value, type.defined.name, idl);
}

export function fromDefined(
  value: unknown,
  typeName: string,
  idl: IdlLike,
): unknown {
  const def = idl.types?.find((t) => t.name === typeName);
  if (!def) throw new Error(`The IDL has no type ${typeName}.`);
  const v = value as Record<string, unknown>;
  if (def.type.kind === "struct") {
    const out: Record<string, unknown> = {};
    for (const f of def.type.fields ?? []) {
      out[camel(f.name)] = fromIdl(field(v, f.name), f.type, idl);
    }
    return out;
  }
  // An Anchor enum decodes as { variantName: { ...fields } }.
  const key = Object.keys(v)[0];
  const variant = def.type.variants.find(
    (x) => x.name === key || camel(x.name) === camel(key),
  );
  if (!variant) throw new Error(`Unknown ${typeName} variant ${key}.`);
  const kind = camel(variant.name);
  if (!variant.fields?.length) return kind;
  const inner = (v[key] ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = { kind };
  for (const f of variant.fields) {
    out[camel(f.name)] = fromIdl(field(inner, f.name), f.type, idl);
  }
  return out;
}

/** How to build Anchor's values, passed in so this file stays Anchor-free. */
export type Makers = {
  bn: (value: bigint | number) => unknown;
  key: (base58: string) => unknown;
};

/**
 * The inverse of fromIdl: our model → what Anchor's Program encoder takes
 * (BN for integers above u32, PublicKey, camelCase fields and enum
 * variants). Enum literals and { kind } objects become { variant: {...} }.
 */
export function toIdl(
  value: unknown,
  type: IdlType,
  idl: IdlLike,
  make: Makers,
): unknown {
  if (typeof type === "string") {
    if (type === "u64" || type === "u128" || type === "i64") {
      return make.bn(value as bigint | number);
    }
    if (type === "pubkey") return make.key(value as string);
    return value;
  }
  if ("vec" in type) {
    return (value as unknown[]).map((v) => toIdl(v, type.vec, idl, make));
  }
  if ("array" in type) {
    return (value as unknown[]).map((v) => toIdl(v, type.array[0], idl, make));
  }
  if ("option" in type) {
    return value === null || value === undefined
      ? null
      : toIdl(value, type.option, idl, make);
  }
  const def = idl.types?.find((t) => t.name === type.defined.name);
  if (!def) throw new Error(`The IDL has no type ${type.defined.name}.`);
  if (def.type.kind === "struct") {
    const v = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const f of def.type.fields ?? []) {
      out[camel(f.name)] = toIdl(v[camel(f.name)], f.type, idl, make);
    }
    return out;
  }
  const kind =
    typeof value === "string" ? value : (value as { kind: string }).kind;
  const variant = def.type.variants.find((x) => camel(x.name) === kind);
  if (!variant) throw new Error(`Unknown ${def.name} variant ${kind}.`);
  const inner: Record<string, unknown> = {};
  for (const f of variant.fields ?? []) {
    inner[camel(f.name)] = toIdl(
      (value as Record<string, unknown>)[camel(f.name)],
      f.type,
      idl,
      make,
    );
  }
  return { [kind]: inner };
}
