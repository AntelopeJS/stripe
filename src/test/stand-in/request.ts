import { randomUUID } from "node:crypto";

import type { WireObject } from "../wire";

const INVALID_REQUEST = "invalid_request_error";
const ID_LENGTH = 24;
const TRUE = "true";
const INTEGER = /^-?\d+$/;
const METADATA_KEY = /^metadata\[([^\]]+)\]$/;
const EXPAND_KEY = /^expand\[\d*\]$/;

interface ErrorBody extends WireObject {
  message: string;
  type?: string;
  code?: string;
  param?: string;
}

export class StandInError extends Error {
  readonly body: WireObject;

  constructor(
    readonly status: number,
    error: ErrorBody,
  ) {
    super(error.message);
    this.body = { error: { type: INVALID_REQUEST, ...error } };
  }
}

export function Invalid(
  message: string,
  code?: string,
  param?: string,
): StandInError {
  return new StandInError(400, { message, code, param });
}

export function Missing(kind: string, id: string, param = "id"): StandInError {
  return new StandInError(404, {
    message: `No such ${kind}: '${id}'`,
    code: "resource_missing",
    param,
  });
}

export function Found<T>(
  records: ReadonlyMap<string, T>,
  kind: string,
  id: string,
  param?: string,
): T {
  const record = records.get(id);
  if (!record) throw Missing(kind, id, param);
  return record;
}

export function NewId(prefix: string): string {
  const body = randomUUID().replace(/-/g, "").slice(0, ID_LENGTH);
  return `${prefix}_${body}`;
}

/**
 * A request's form-encoded parameters. Each read marks its parameter, so that
 * one the stand-in does not model is refused instead of silently ignored.
 */
export class Params {
  private readonly unread: Set<string>;

  constructor(private readonly values: URLSearchParams) {
    this.unread = new Set(values.keys());
  }

  text(name: string): string | undefined {
    this.unread.delete(name);
    return this.values.get(name) || undefined;
  }

  required(name: string): string {
    const value = this.text(name);
    if (value === undefined) {
      throw Invalid(
        `Missing required param: ${name}.`,
        "parameter_missing",
        name,
      );
    }
    return value;
  }

  flag(name: string): boolean {
    return this.text(name) === TRUE;
  }

  integer(name: string): number | undefined {
    const value = this.text(name);
    if (value === undefined) return undefined;
    if (!INTEGER.test(value)) {
      throw Invalid(
        `Invalid integer: ${value}`,
        "parameter_invalid_integer",
        name,
      );
    }
    return Number(value);
  }

  requiredInteger(name: string): number {
    this.required(name);
    return this.integer(name) ?? 0;
  }

  only(name: string, modelled: string): void {
    const value = this.text(name);
    if (value !== modelled) {
      throw Invalid(
        `The stand-in models ${name}=${modelled} only, not ${value}`,
        undefined,
        name,
      );
    }
  }

  metadata(): Record<string, string> {
    return Object.fromEntries(
      this.matching(METADATA_KEY).filter(([, value]) => value !== ""),
    );
  }

  expansions(): string[] {
    return this.matching(EXPAND_KEY).map(([, value]) => value);
  }

  assertAllRead(): void {
    const [name] = this.unread;
    if (name !== undefined) {
      throw Invalid(
        `The stand-in does not model the parameter ${name}`,
        "parameter_unknown",
        name,
      );
    }
  }

  private matching(pattern: RegExp): [string, string][] {
    return [...this.values].flatMap(([name, value]) => {
      const match = pattern.exec(name);
      if (!match) return [];
      this.unread.delete(name);
      return [[match[1] ?? name, value]];
    });
  }
}
