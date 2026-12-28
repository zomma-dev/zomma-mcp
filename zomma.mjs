/**
 * Zomma Portals client for Node 22+. No package installation or build step.
 * Keep this on your backend. One client per workspace credential.
 */
import { randomUUID } from "node:crypto"
import { setTimeout as wait } from "node:timers/promises"

export class ZommaError extends Error {
  constructor(message, { requestId, status, detail, retryAfter } = {}) {
    super(message)
    this.name = "ZommaError"
    Object.assign(this, { requestId, status, detail, retryAfter })
  }
}

function segment(value) {
  if (typeof value !== "string" || !value || value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new TypeError("Supply one ID, not a path.")
  }
  return encodeURIComponent(value)
}

export const SANDBOX_URL = "https://docs.zommalabs.com/api/v1"

// Demo clients deliberately ignore the caller's workspace configuration.
export function sandbox(baseURL = SANDBOX_URL) {
  return client(baseURL, null, true)
}

export function zomma({ baseURL = process.env.ZOMMA_API_URL, apiKey = process.env.ZOMMA_API_KEY } = {}) {
  if (typeof apiKey !== "string" || !apiKey.trim()) throw new TypeError("Set ZOMMA_API_KEY on your backend.")
  return client(baseURL, apiKey, false)
}

export function verifyBase(baseURL, demo) {
  if (!baseURL) throw new TypeError("Set ZOMMA_API_URL on your backend.")
  const host = new URL(baseURL)
  const hosted = host.hostname.replace(/\.$/, "") === "docs.zommalabs.com"
  const local = host.hostname === "127.0.0.1" && host.protocol === "http:"
  if (
    host.username ||
    host.password ||
    host.search ||
    host.hash ||
    !/^\/api\/v1\/?$/.test(host.pathname) ||
    (demo ? host.origin !== new URL(SANDBOX_URL).origin && !local : host.protocol !== "https:" || hosted)
  ) {
    throw new TypeError(
      demo
        ? "Use the public sandbox or the local demo."
        : "Use the HTTPS API base ending in /api/v1 from Settings → API access.",
    )
  }
  return host.origin + "/api/v1"
}

function client(baseURL, apiKey, demo) {
  const base = verifyBase(baseURL, demo)
  async function send(path, { data, upload, download, requestId, signal } = {}) {
    const headers = demo ? {} : { Authorization: "Bearer " + apiKey }
    const write = data !== undefined
    if (write) {
      requestId ??= randomUUID()
      if (typeof requestId !== "string" || !/^[!-~]{1,128}$/.test(requestId))
        throw new TypeError("Invalid requestId")
      headers["Content-Type"] = "application/json"
      headers["Idempotency-Key"] = requestId
    }
    const body = write ? JSON.stringify(data) : upload
    signal?.throwIfAborted()
    try {
      const response = await fetch(base + path, {
        method: body ? "POST" : "GET",
        headers,
        body,
        signal,
        redirect: download ? "follow" : "error",
      })
      if (response.ok) return download ? response : await response.json()
      const { detail } = await response.json().catch(() => ({}))
      const reason = typeof detail === "string" ? detail : detail?.message
      throw new ZommaError(reason || "Zomma returned HTTP " + response.status, {
        status: response.status,
        detail,
        requestId,
        retryAfter: Number(response.headers.get("retry-after")) || undefined,
      })
    } catch (error) {
      if (error instanceof ZommaError) throw error
      if (!write) throw error
      // A lost acknowledgement can hide a successful submission.
      throw new ZommaError(
        "No confirmation. Reuse this requestId and the same payload to check acceptance.",
        { requestId },
      )
    }
  }

  function portal(id, sessionKey) {
    const root = "/portals/" + segment(id)
    const post = (suffix, data, requestId) => send(root + suffix, { data, requestId })
    const taskPath = (task) => "/tasks/" + segment(typeof task === "string" ? task : task?.id)
    const task = async (receipt, { signal } = {}) => {
      const id = typeof receipt === "string" ? receipt : receipt?.id
      const data = await send(root + taskPath(id), { signal })
      if (data?.id !== id) throw new ZommaError("The response belongs to a different task.")
      return data
    }
    const scoped = (data, fileIds) => ({ ...data, session_key: sessionKey, file_ids: fileIds })
    return {
      id,
      mcpURL: base + root + "/mcp",
      openapiURL: base + root + "/openapi.json",
      info: () => send(root),
      schema: () => send(root + "/openapi.json"),
      actions: async ({ versions = false } = {}) =>
        (await send(root + "/actions" + (versions ? "?versions=true" : ""))).actions,
      template: () => send(root + "/template"),
      map: ({ requestId, template } = {}) => post("/map", { template }, requestId),
      addAction: (instruction, { requestId } = {}) => post("/actions", { instruction }, requestId),
      ask: (instruction, { requestId, fileIds } = {}) =>
        post("/ask", scoped({ instruction }, fileIds), requestId),
      run(name, version, input = {}, { requestId, fileIds } = {}) {
        if (!Number.isSafeInteger(version) || version < 1)
          throw new TypeError("Supply the action version number.")
        return post("/actions/" + segment(name) + "/v" + version, scoped({ input }, fileIds), requestId)
      },
      inCase(key) {
        if (typeof key !== "string" || !key.trim()) throw new TypeError("Supply an opaque case key.")
        return portal(id, key)
      },
      reset({ requestId } = {}) {
        if (!sessionKey) throw new TypeError("Use inCase(key).reset() to choose the case to forget.")
        return post("/sessions/reset", { session_key: sessionKey }, requestId)
      },
      task,
      async wait(receipt, { signal, intervalMs = 3000 } = {}) {
        // Setup can report a failure before a task ID has been allocated.
        if (!receipt?.id && ["failed", "uncertain"].includes(receipt?.state)) return receipt
        for (;;) {
          try {
            const current = await task(receipt, { signal })
            if (!["queued", "starting", "running"].includes(current.state)) return current
          } catch (error) {
            if (error.status !== 429 || !error.retryAfter) throw error
            await wait(error.retryAfter * 1000, undefined, { signal })
            continue
          }
          await wait(intervalMs, undefined, { signal })
        }
      },
      answer: (receipt, answer, { requestId } = {}) =>
        post(taskPath(receipt) + "/answer", { answer }, requestId),
      cancel: (receipt, { requestId } = {}) => post(taskPath(receipt) + "/cancel", {}, requestId),
      files: async (receipt) => (await send(root + taskPath(receipt) + "/files")).files,
      download: (receipt, fileId) =>
        send(root + taskPath(receipt) + "/files/" + segment(fileId), { download: true }),
      changeEvaluation: (instruction, { fileIds, taskIds, requestId } = {}) =>
        post("/eval", { instruction, file_ids: fileIds, task_ids: taskIds }, requestId),
      scheduleCheck: (datasetId, every, { requestId } = {}) =>
        post("/eval/checks", { dataset_id: datasetId, every }, requestId),
    }
  }
  return {
    portal,
    schema: () => send("/openapi.json"),
    workspace: () => send("/me"),
    portals: async () => (await send("/portals")).portals,
    computers: async () => (await send("/runtime-devices")).devices,
    connect: (target, { requestId } = {}) => send("/portals", { data: target, requestId }),
    async upload(file, filename) {
      if (!(file instanceof Blob)) throw new TypeError("Supply a Blob or File, and a filename.")
      const form = new FormData()
      form.set("file", file, filename ?? file.name ?? "records.txt")
      return (await send("/uploads", { upload: form })).upload_id
    },
    evaluations(specialistId) {
      const path = "/specialists/" + segment(specialistId) + "/eval/agent"
      return {
        list: () => send(path),
        cases: (datasetId, { offset = 0, limit = 50 } = {}) => {
          const page = new URLSearchParams({ offset, limit })
          return send(path + "/datasets/" + segment(datasetId) + "/cases?" + page)
        },
        everFailed: (datasetId) => send(path + "/datasets/" + segment(datasetId) + "/regressions"),
        run: (datasetId, { requestId, caseIds, sample, regressionRevision, procedureVersion } = {}) =>
          send(path + "/runs", {
            requestId,
            data: {
              dataset_id: datasetId,
              case_ids: caseIds,
              sample,
              regression_revision: regressionRevision,
              procedure_version: procedureVersion,
            },
          }),
        results: (runId) => send(path + "/runs/" + segment(runId) + "/results"),
      }
    },
  }
}
