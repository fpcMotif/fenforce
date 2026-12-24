const isObject = (value: unknown): value is object =>
  typeof value === 'object' && value !== null;

const isSameBytes = (left: ArrayBuffer, right: ArrayBuffer) => {
  const leftBytes = new Uint8Array(left);
  const rightBytes = new Uint8Array(right);

  return (
    leftBytes.length === rightBytes.length &&
    leftBytes.every((byte, index) => byte === rightBytes[index])
  );
};

const isSameObject = (left: object, right: object) => {
  // An absent field and an undefined one are stored the same way in Convex.
  const leftValues = new Map<string, unknown>(Object.entries(left));
  const rightValues = new Map<string, unknown>(Object.entries(right));
  const keys = new Set([...leftValues.keys(), ...rightValues.keys()]);

  return [...keys].every((key) =>
    isSameValue(leftValues.get(key), rightValues.get(key)),
  );
};

export const isSameValue = (left: unknown, right: unknown): boolean => {
  if (!isObject(left) || !isObject(right)) return Object.is(left, right);
  if (left instanceof ArrayBuffer && right instanceof ArrayBuffer)
    return isSameBytes(left, right);
  if (Array.isArray(left) !== Array.isArray(right)) return false;

  return isSameObject(left, right);
};
