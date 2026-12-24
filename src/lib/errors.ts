import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

export type HttpErrorStatus = 400 | 401 | 403 | 404 | 409 | 500;

export class AppError extends Error {
  public readonly statusCode: HttpErrorStatus;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: HttpErrorStatus,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message: string, code = "BAD_REQUEST"): AppError {
  return new AppError(400, code, message);
}

export function unauthorized(
  message = "Debes iniciar sesión para realizar esta acción.",
  code = "UNAUTHORIZED",
): AppError {
  return new AppError(401, code, message);
}

export function forbidden(
  message = "No tienes permisos para realizar esta acción.",
  code = "FORBIDDEN",
): AppError {
  return new AppError(403, code, message);
}

export function notFound(message: string, code = "NOT_FOUND"): AppError {
  return new AppError(404, code, message);
}

export function conflict(
  message: string,
  code = "CONFLICT",
  details?: Record<string, unknown>,
): AppError {
  return new AppError(409, code, message, details);
}

export function isPrismaUniqueError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export function getPrismaUniqueTargets(
  error: Prisma.PrismaClientKnownRequestError,
): string[] {
  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.map((item) => String(item));
  }
  if (typeof target === "string") {
    return [target];
  }
  return [];
}

export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode },
    );
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      const targets = getPrismaUniqueTargets(error);
      return NextResponse.json(
        {
          error: {
            code: "UNIQUE_CONFLICT",
            message: "Ya existe un registro con los mismos datos únicos.",
            ...(targets.length > 0 ? { details: { fields: targets } } : {}),
          },
        },
        { status: 409 },
      );
    }

    if (error.code === "P2025") {
      return NextResponse.json(
        {
          error: {
            code: "NOT_FOUND",
            message: "El recurso solicitado no existe.",
          },
        },
        { status: 404 },
      );
    }

    if (error.code === "P2003") {
      return NextResponse.json(
        {
          error: {
            code: "INVALID_RELATION",
            message: "La referencia relacionada no es válida.",
          },
        },
        { status: 400 },
      );
    }
  }

  if (error instanceof SyntaxError) {
    return NextResponse.json(
      {
        error: {
          code: "INVALID_JSON",
          message: "El cuerpo de la solicitud no es un JSON válido.",
        },
      },
      { status: 400 },
    );
  }

  console.error("[Navaja & Co. API Error]", error);
  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "Ocurrió un error interno inesperado.",
      },
    },
    { status: 500 },
  );
}