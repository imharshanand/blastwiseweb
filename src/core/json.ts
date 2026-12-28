/**
 * Readers for untrusted JSON: saved files today, server and generated designs
 * later. Each one throws the given error when a value has the wrong type.
 */
export type JsonObject = Readonly<Record<string, unknown>>;

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class JsonReader {
  private readonly json: JsonObject;
  private readonly fail: () => Error;

  constructor(value: unknown, fail: () => Error) {
    if (!isObject(value)) throw fail();
    this.json = value;
    this.fail = fail;
  }

  get(key: string): unknown {
    return Object.hasOwn(this.json, key) ? this.json[key] : undefined;
  }

  number(key: string): number {
    const value = this.get(key);
    if (typeof value !== 'number') throw this.fail();
    return value;
  }

  optionalNumber(key: string): number | null {
    return this.get(key) == null ? null : this.number(key);
  }

  integer(key: string): number {
    const value = this.number(key);
    if (!Number.isSafeInteger(value)) throw this.fail();
    return value;
  }

  optionalString(key: string): string | null {
    const value = this.get(key) ?? null;
    if (value !== null && typeof value !== 'string') throw this.fail();
    return value;
  }

  object(key: string): JsonReader {
    return new JsonReader(this.get(key), this.fail);
  }

  optionalObject(key: string): JsonReader | null {
    return this.get(key) == null ? null : this.object(key);
  }

  entries(): [string, unknown][] {
    return Object.entries(this.json);
  }

  private array(key: string): unknown[] {
    const value = this.get(key);
    if (!Array.isArray(value)) throw this.fail();
    return value;
  }

  objects<T>(key: string, parse: (item: JsonReader) => T): T[] {
    return this.array(key).map((item) => parse(new JsonReader(item, this.fail)));
  }

  integers(key: string): number[] {
    return this.array(key).map((item) => {
      if (!Number.isSafeInteger(item)) throw this.fail();
      return item as number;
    });
  }
}
