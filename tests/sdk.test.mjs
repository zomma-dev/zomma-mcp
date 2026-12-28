import assert from "node:assert/strict"
import { test } from "node:test"
import { zomma, ZommaError } from "../zomma.mjs"

const config = { baseURL: "https://platform.example.test/api/v1/", apiKey: "local-example" }

test("continue one case, recover a lost response, and stop polling when a person is needed", async (t) => {
  const records = []
  let lost = true
  const results = [
    { state: "running" },
    { state: "starting", message: "Waiting for the linked computer." },
    { state: "running" },
    { state: "needs_input", question: "Which office?" },
  ]
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer local-example")
    if (options.method === "GET") {
      assert.equal(url, config.baseURL + "portals/portal_a/tasks/pt_1")
      return Response.json({ id: "pt_1", ...results.shift() })
    }
    records.push({ url, id: options.headers["Idempotency-Key"], body: JSON.parse(options.body) })
    if (lost) {
      lost = false
      throw new Error("Lost acknowledgement")
    }
    return Response.json({ id: "pt_1", state: "queued", status_url: "https://ignore.example.test/" })
  })
  const account = zomma(config).portal("portal_a")
  const flow = account.inCase("opaque")
  let key
  await assert.rejects(flow.run("get_order", 2, { order: "0042" }), (error) => {
    assert(error instanceof ZommaError)
    key = error.requestId
    return !!key
  })
  const receipt = await flow.run("get_order", 2, { order: "0042" }, { requestId: key })
  assert.deepEqual(records[0], records[1])
  assert.equal(records[0].url, config.baseURL + "portals/portal_a/actions/get_order/v2")
  assert.deepEqual(records[0].body, { session_key: "opaque", input: { order: "0042" } })
  const waiting = await flow.wait(receipt, { intervalMs: 1 })
  assert.equal(waiting.question, "Which office?")
  await flow.answer(receipt, "Seattle")
  await flow.ask("What was the order number?")
  await flow.reset()
  await account.ask("Start again")
  assert.deepEqual(
    records.slice(2).map((row) => row.body),
    [
      { answer: "Seattle" },
      { session_key: "opaque", instruction: "What was the order number?" },
      { session_key: "opaque" },
      { instruction: "Start again" },
    ],
  )
})

test("never return a successful result for another task", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ id: "pt_other", state: "succeeded", result: { remaining: 0 } }),
  )
  const portal = zomma(config).portal("portal_a")
  await assert.rejects(portal.wait({ id: "pt_requested" }), /different task/)
})

test("the key stays on the configured origin and a conflict never retries a write", async (t) => {
  assert.throws(() => zomma({ ...config, baseURL: "http://example.test/api/v1" }))
  const client = zomma(config)
  assert.throws(() => client.portal("../wrong"))
  const calls = t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { detail: { code: "request_pending_or_indeterminate", message: "Check the job first" } },
      { status: 409 },
    ),
  )
  await assert.rejects(
    client.connect({ url: "https://supplies.example.test" }, { requestId: "store-17" }),
    (error) =>
      error.status === 409 &&
      error.requestId === "store-17" &&
      error.detail.code === "request_pending_or_indeterminate",
  )
  assert.equal(calls.mock.callCount(), 1)
})

test("keep discovery usable when the private copy did not start", async (t) => {
  const client = zomma(config)
  const calls = t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url === config.baseURL + "portals")
      return Response.json({
        id: "portal_new",
        map: { id: "pt_map", state: "queued" },
        eval: { state: "failed", message: "No build" },
      })
    if (url.endsWith("/tasks/pt_map")) return Response.json({ id: "pt_map", state: "ready" })
    assert.equal(url, config.baseURL + "portals/portal_new/eval")
    assert.deepEqual(JSON.parse(init.body), {})
    return Response.json({ id: "pt_build", state: "queued" })
  })
  const created = await client.connect({ url: "https://practice.example.test/" })
  const account = client.portal(created.id)
  assert.equal((await account.wait(created.map)).state, "ready")
  assert.equal((await account.wait(created.eval)).message, "No build")
  assert.equal((await account.changeEvaluation()).id, "pt_build")
  assert.equal(calls.mock.callCount(), 3)
})

test("inspect two pages and start a run on the chosen case", async (t) => {
  const cases = [
    { case_id: "RT-037", expected: "found" },
    { case_id: "RT-073", expected: "not_found" },
  ]
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const { pathname, searchParams } = new URL(url)
    if (options.method === "GET") {
      assert.equal(pathname, "/api/v1/specialists/sp_store/eval/agent/datasets/ds_1/cases")
      assert.equal(searchParams.get("limit"), "1")
      const index = Number(searchParams.get("offset"))
      return Response.json({
        cases: [cases[index]],
        dataset_revision: 1,
        next_offset: index === 0 ? 1 : null,
        total: 2,
      })
    }
    assert.deepEqual(JSON.parse(options.body), { dataset_id: "ds_1", case_ids: ["RT-073"] })
    return Response.json({ run_id: "brun_2" })
  })
  const evaluations = zomma(config).evaluations("sp_store")
  const first = await evaluations.cases("ds_1", { limit: 1 })
  const last = await evaluations.cases("ds_1", { limit: 1, offset: first.next_offset })
  assert.equal(first.dataset_revision, last.dataset_revision)
  assert.equal(last.next_offset, null)
  const run = await evaluations.run("ds_1", { caseIds: [last.cases[0].case_id] })
  assert.equal(run.run_id, "brun_2")
})

test("seed an evaluation and run only the failed case from its saved revision", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = url.slice(config.baseURL.length)
    if (path === "uploads") {
      assert.equal(await options.body.get("file").text(), "PO-42")
      return Response.json({ upload_id: "upl_a" })
    }
    if (path === "portals/portal_a/eval") {
      assert.deepEqual(JSON.parse(options.body), {
        instruction: "Find late orders",
        file_ids: ["upl_a"],
        task_ids: ["pt_real"],
      })
      return Response.json({ id: "pt_1" })
    }
    assert.equal(path, "specialists/sp_store/eval/agent/runs")
    assert.deepEqual(JSON.parse(options.body), {
      dataset_id: "ds_1",
      regression_revision: 2,
      case_ids: ["PO-42"],
    })
    return Response.json({ run_id: "brun_1" })
  })
  const client = zomma(config)
  const file = await client.upload(new Blob(["PO-42"]), "orders.txt")
  await client
    .portal("portal_a")
    .changeEvaluation("Find late orders", { fileIds: [file], taskIds: ["pt_real"] })
  const run = await client.evaluations("sp_store").run("ds_1", { caseIds: ["PO-42"], regressionRevision: 2 })
  assert.equal(run.run_id, "brun_1")
})

test("read a workspace balance through the personal credential without creating work", async (t) => {
  const billing = { grantedUsd: 50, remainingUsd: 23.25, exhausted: false }
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, config.baseURL + "me")
    assert.equal(options.method, "GET")
    assert.equal(options.headers.Authorization, "Bearer " + config.apiKey)
    return Response.json({ apiCredits: billing })
  })
  assert.deepEqual((await zomma(config).workspace()).apiCredits, billing)
})
