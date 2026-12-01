import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const FORWARDED_REQUEST_HEADERS = [
  "cookie",
  "content-type",
  "origin",
  "x-forwarded-for",
  "sec-fetch-site",
  "sec-fetch-mode",
  "sec-fetch-dest",
  "accept",
  "if-none-match",
] as const;

const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "content-disposition",
  "clear-site-data",
  "cache-control",
  "etag",
  "vary",
] as const;

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
): Promise<Response> {
  const { path: pathSegments } = await context.params;
  const backendBase = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:8000").replace(
    /\/+$/,
    ""
  );
  const targetUrl = `${backendBase}/api/${pathSegments.join("/")}${req.nextUrl.search}`;
  const isPublicCoursesGet =
    req.method === "GET" &&
    pathSegments.length === 1 &&
    pathSegments[0] === "courses" &&
    req.nextUrl.search === "";

  const requestHeaders = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    if (isPublicCoursesGet && name === "cookie") continue;
    const value = req.headers.get(name);
    if (value !== null) {
      requestHeaders.set(name, value);
    }
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  const body = hasBody ? await req.arrayBuffer() : undefined;

  let upstream: Response;
  try {
    const useNextRevalidate = isPublicCoursesGet && !requestHeaders.has("if-none-match");
    upstream = await fetch(targetUrl, {
      method: req.method,
      headers: requestHeaders,
      body: body && body.byteLength > 0 ? body : undefined,
      ...(useNextRevalidate ? { next: { revalidate: 60 } } : { cache: "no-store" }),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Layanan backend tidak tersedia." },
      { status: 502 }
    );
  }

  const responseHeaders = new Headers();
  for (const name of FORWARDED_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value !== null) {
      responseHeaders.set(name, value);
    }
  }

  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", cookie);
  }

  const isNullBodyStatus =
    upstream.status === 204 || upstream.status === 205 || upstream.status === 304;
  const responseBody = isNullBodyStatus ? null : await upstream.arrayBuffer();

  return new NextResponse(responseBody, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, context);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, context);
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, context);
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, context);
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return proxyRequest(req, context);
}
