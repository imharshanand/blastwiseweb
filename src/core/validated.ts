declare const validated: unique symbol;

/**
 * A design that has passed its `create…` function. Analysis functions only
 * accept these, so the compiler stops an unchecked design from being used.
 */
export type Validated<T> = Readonly<T> & { readonly [validated]: true };

/** Only for the `create…` functions, after every check has passed. */
export const markValidated = <T>(value: T) => value as Validated<T>;
