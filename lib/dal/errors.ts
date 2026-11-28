/** Thrown when a resource doesn't exist OR the actor may not see it (never reveal which). */
export class NotFoundError extends Error {
  constructor(what = "资源") {
    super(`${what}不存在或无权访问`);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}
