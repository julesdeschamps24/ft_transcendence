// Calls to our API. It answers on the page's own origin (Nginx, or the Vite
// proxy in dev): the session cookie goes with every request by itself.

// Reads the JSON answer, if there is one: a 204 has no body, and a proxy
// error page (Nginx) is HTML, not JSON
function jsonBody(contentType, read) {
  return contentType?.includes("application/json") ? read() : null;
}

// A GET, or a request with a JSON body. Resolves with { status, body } for
// every answer, errors included: the caller chooses what to show. Rejects
// only when the server cannot be reached.
export async function request(url, { method = "GET", json } = {}) {
  const res = await fetch(url, {
    method,
    headers: json ? { "content-type": "application/json" } : undefined,
    body: json ? JSON.stringify(json) : undefined,
  });
  const body = await jsonBody(res.headers.get("content-type"), () =>
    res.json(),
  );
  return { status: res.status, body };
}

// Sends a form with a file. fetch cannot tell how much of a request has been
// sent, XMLHttpRequest can: onProgress gets a number from 0 to 1.
// Same answers as request().
export function uploadForm(url, formData, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      const body = jsonBody(xhr.getResponseHeader("content-type"), () =>
        JSON.parse(xhr.responseText),
      );
      resolve({ status: xhr.status, body });
    };
    xhr.onerror = () => reject(new Error("The server cannot be reached"));
    xhr.send(formData);
  });
}

// Used by the auth pages, Nav and the drawings page: resolves with the
// JSON body and throws an Error named after the API's error code.
export async function apiRequest(path, options = {}) {
  const response = await fetch(path, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.error ?? body?.code ?? "REQUEST_FAILED");
    error.status = response.status;
    throw error;
  }
  return body;
}
