/** Compile-time exhaustiveness check for discriminated unions and string literal switches. */
export function assertNever(value: never): never {
  throw new Error(`Unhandled variant: ${JSON.stringify(value)}`);
}
