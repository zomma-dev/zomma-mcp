/** Developer onboarding. Only the browser authorizes key management. */
import { randomUUID } from "node:crypto"
import { setTimeout as delay } from "node:timers/promises"
import { parseArgs } from "node:util"
import { digest, withSetupFiles } from "./setup-files.mjs"
import { ZommaError, zomma } from "./zomma.mjs"

const string = { type: "string" },
  flag = { type: "boolean" }
const options = {
  url: string,
  portal: string,
  app: string,
  device: string,
  name: string,
  context: string,
  org: string,
  new: flag,
  staging: flag,
  wait: flag,
  "enable-api": flag,
  "allow-ask": flag,
  action: { ...string, multiple: true },
  output: string,
  source: string,
}
const opaque = /^[A-Za-z0-9_][A-Za-z0-9_.@-]*$/

const agents = {
  "claude-code": "claude-code",
  claude: "claude-code",
  codex: "codex",
  cursor: "cursor",
  "cursor-cli": "cursor",
  "gemini-cli": "gemini-cli",
  gemini: "gemini-cli",
  antigravity: "antigravity",
  opencode: "opencode",
  "github-copilot": "copilot",
  "github-copilot-cli": "copilot",
  amp: "amp",
  devin: "devin",
}

/** The coding agent running this command, from a fixed list, or "none". A best guess, never a raw value. */
export function codingAgent(env = process.env) {
  // AI_AGENT is the shared convention, such as claude-code_2-1-346_agent or devin@1.
  const named = env.AI_AGENT?.trim()
    .toLowerCase()
    .split(/[@_/\s]/)[0]
  if (named) return Object.hasOwn(agents, named) ? agents[named] : "other"
  // Only variables an agent sets on the commands it runs. Settings such as
  // CODEX_HOME also exist in a person's own terminal. Amp sets CLAUDECODE too.
  if (env.AGENT === "amp") return "amp"
  if (env.CURSOR_AGENT) return "cursor"
  if (env.GEMINI_CLI) return "gemini-cli"
  if (env.CODEX_SANDBOX || env.CODEX_CI || env.CODEX_THREAD_ID) return "codex"
  if (env.ANTIGRAVITY_AGENT) return "antigravity"
  if (env.OPENCODE) return "opencode"
  if (env.CLAUDECODE) return "claude-code"
  if (env.COPILOT_CLI) return "copilot"
  return "none"
}

/** DO_NOT_TRACK=1 is the shared opt-out. Empty, 0 and false leave it off. */
const optedOut = () => !["", "0", "false"].includes((process.env.DO_NOT_TRACK ?? "").trim().toLowerCase())

function plan(args) {
  let values
  try {
    values = parseArgs({ args, options }).values
  } catch {
    throw new Error("Unknown setup option or missing value. Run zomma setup --help.")
  }
  const { url, app, name, device, context, portal, org } = values
  if (
    [url, app, portal].filter(Boolean).length > 1 ||
    !!app !== !!device ||
    (values.new && !(url || app)) ||
    [device, portal, org].some((id) => id && !opaque.test(id))
  )
    throw new Error("Use --url, --app with --device, or --portal with a connection ID.")
  if (values.source !== undefined && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(values.source))
    throw new Error("Use --source with a project name in lowercase letters, numbers and dashes.")
  let target
  if (url) {
    const entry = URL.parse(url)
    if (
      !entry ||
      entry.protocol !== "https:" ||
      entry.username ||
      entry.password ||
      entry.href.includes("?") ||
      entry.href.includes("#") ||
      url.includes("\\") ||
      url.includes("@")
    )
      throw new Error("Use an HTTPS entry page without a password, query, or fragment.")
    target = { url: entry.href, name, context }
  } else if (app) target = { app_name: app, device_id: device, name, context }
  if (!target && (name || context))
    throw new Error("Use --name and --context with a new URL or installed app.")
  const actions = [...new Set(values.action)].sort().map((ref) => {
    const [action, version, ...extra] = ref.split("@")
    if (
      !/^[a-z][a-z0-9_]{0,47}$/.test(action) ||
      !/^[1-9][0-9]*$/.test(version) ||
      !Number.isSafeInteger(Number(version)) ||
      extra.length
    )
      throw new Error("Pin an action with --action name@1. Repeat for another version.")
    return { name: action, version: Number(version) }
  })
  return {
    ...values,
    target,
    actions,
    allowAsk: !!values["allow-ask"],
    envFile: values.output || ".env.zomma",
  }
}

function sessionClient(origin) {
  return async (path, { token, method, data, sentBy } = {}) => {
    if (optedOut()) sentBy = undefined
    const response = await fetch(origin + path, {
      redirect: "error",
      method: method ?? (data ? "POST" : "GET"),
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(sentBy?.source ? { "X-Zomma-Source": sentBy.source } : {}),
        ...(sentBy?.agent ? { "X-Zomma-Agent": sentBy.agent } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
    })
    const result = await response.json().catch(() => ({}))
    // Server rejection bodies can include a credential or customer input.
    if (!response.ok) {
      const reason =
        {
          401: "Sign in again to continue.",
          403: "Check that the email is verified and the account has workspace permission.",
          409: "Check existing workspace access and active keys before retrying.",
          410: "This browser sign-in expired or was declined. Run setup again.",
          422: "Check the connection and the available action versions.",
        }[response.status] || "Retry the same setup command."
      throw Object.assign(new Error("Zomma returned HTTP " + response.status + ". " + reason), {
        status: response.status,
      })
    }
    return result
  }
}

function expiresAt(value) {
  const expiry = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(value) ? value : value + "Z")
  if (!Number.isFinite(expiry)) throw new Error("Sign-in did not return an expiration time.")
  return expiry
}

async function signIn(call, files, args, print) {
  const { state, save } = files
  if (state.session?.expires > Date.now() + 5000) return state.session.token
  delete state.session
  let login = state.login
  if (!login || login.expires <= Date.now()) {
    const sentBy = { source: args.source, agent: codingAgent() }
    const pending = await call("/auth/device/start", { data: {}, sentBy })
    const url = new URL(pending.verificationUriComplete || pending.verificationUri)
    if (url.protocol !== "https:" || !pending.deviceCode || !pending.userCode)
      throw new Error("Zomma did not provide a secure sign-in link.")
    login = state.login = {
      device: pending.deviceCode,
      url: url.href,
      code: pending.userCode,
      expires: expiresAt(pending.expiresAt),
      pollAt: Date.now() + 1000 * (pending.intervalSeconds || 5),
      sentBy,
    }
    await save()
    print({
      status: "sign_in",
      url: login.url,
      code: login.code,
      expires_at: new Date(login.expires).toISOString(),
      next:
        "Sign in and confirm the code only if you started this setup. The CLI can create a workspace and API keys. " +
        (args.wait
          ? "This process will continue automatically."
          : "Run the same command again after approval."),
    })
    if (!args.wait) return
  }
  for (;;) {
    await delay(Math.max(0, login.pollAt - Date.now()))
    let result
    try {
      result = await call("/auth/device/exchange", {
        data: { deviceCode: login.device, createDeveloperWorkspace: !args.org && !state.org },
        sentBy: login.sentBy,
      })
    } catch (error) {
      if (error.status && error.status < 500 && error.status !== 429) {
        delete state.login
        await save()
      }
      throw error
    }
    if (result.status === "pending" && Date.now() < login.expires) {
      login.pollAt = Date.now() + 1000 * Math.max(1, result.intervalSeconds || 5)
      await save()
      if (args.wait) continue
      print({
        status: "sign_in",
        url: login.url,
        code: login.code,
        next: "Waiting for browser approval. Run the same command again.",
      })
      return
    }
    delete state.login
    await save()
    if (result.status !== "approved" || !result.accessToken)
      throw new Error("Sign-in was not approved. Run setup again.")
    // Do not persist a refresh credential. An unfinished setup can use the
    // short-lived session to select a workspace or pin discovered actions.
    state.session = { token: result.accessToken, expires: expiresAt(result.accessTokenExpiresAt) }
    await save()
    return result.accessToken
  }
}

async function workspace(call, files, args, token, print) {
  const { state, save } = files
  const { orgs } = await call("/api/auth/orgs", { token })
  const org = args.org || state.org
  if (!org && orgs.length > 1) {
    print({
      status: "choose_workspace",
      workspaces: orgs.map(({ id, name }) => ({ id, name })),
      next: "Run the same command with --org ID for the intended workspace.",
    })
    return
  }
  const selected = orgs.find((item) => (org ? item.id === org : item.current))
  if (!selected)
    throw new Error(
      "No matching workspace. Verify your email and check whether developer signup is available here.",
    )
  if (!selected.current) {
    const result = await call("/api/auth/switch-org", { token, data: { org_id: selected.id } })
    if (!result.accessToken || result.user?.orgId !== selected.id)
      throw new Error("Could not select that workspace.")
    state.session = { token: result.accessToken, expires: expiresAt(result.accessTokenExpiresAt) }
    await save()
    token = result.accessToken
  }
  const access = await call("/api/personal-access", { token })
  if (access.orgId !== selected.id || (state.user && state.user !== access.userId))
    throw new Error("This project belongs to another account. Use its original sign-in.")
  state.org = selected.id
  state.user = access.userId
  await save()
  if (!access.enabled) {
    if (!access.canConfigure) throw new Error("A workspace admin needs to enable API access.")
    if (!args["enable-api"]) {
      print({
        status: "api_disabled",
        workspace: selected.id,
        next: "This affects the whole workspace. If authorized, repeat with --enable-api.",
      })
      return
    }
    await call("/api/personal-access", { token, method: "PATCH", data: { enabled: true } })
  }
  if ((args.target || args.portal || state.portal) && !access.canConfigure)
    throw new Error("A workspace admin needs to connect this portal and grant its actions.")
  return token
}

async function issue(call, files, token, grant) {
  const { state, save } = files
  const path = grant ? files.project : files.workspace
  // Persist the unique operation label before minting. If a reply was lost,
  // only this user's orphan for this exact setup attempt may be retired.
  const endpoint = "/api/personal-access/keys"
  if (state.issuing) {
    const list = await call("/api/personal-access", { token })
    for (const row of list.keys) {
      if (
        row.name === state.issuing &&
        row.userId === state.user &&
        !row.revokedAt &&
        /^pak_[0-9a-f]{32}$/.test(row.id)
      )
        await call(endpoint + "/" + row.id, { token, method: "DELETE" })
    }
  }
  state.issuing = "Zomma CLI " + (grant ? "app " : "workspace ") + randomUUID()
  await save()
  const key = await call(endpoint, { token, data: { name: state.issuing, portalGrant: grant } })
  try {
    await files.write(path, key.secret, grant?.portal_id)
  } catch (error) {
    if (/^pak_[0-9a-f]{32}$/.test(key.id)) await call(endpoint + "/" + key.id, { token, method: "DELETE" })
    throw error
  }
  delete state.issuing
  state[grant ? "appKey" : "personalKey"] = { id: key.id, expires: key.expiresAt, grant }
  await save()
  return key.secret
}

function publicStatus(item) {
  if (!item) return
  return { id: item.id, state: item.state, status_url: item.status_url }
}

export async function setup(argv, print = (value) => console.log(JSON.stringify(value))) {
  const args = plan(argv)
  const origin = args.staging ? "https://api-dev.zomma.computer" : "https://api.zomma.computer"
  return withSetupFiles(origin, args.envFile, async (files) => {
    try {
      return await configure(origin, args, files, print)
    } catch (error) {
      if (error.status === 401 && files.state.session) {
        delete files.state.session
        await files.save()
      }
      if (error instanceof ZommaError && error.status === 401)
        throw new Error(
          "An API key expired or was revoked. Choose a new file with --output to authorize replacement keys.",
        )
      if (error instanceof ZommaError && error.status === 402)
        throw new Error(
          "This workspace has used its API credit. Check the balance with the personal key before retrying.",
        )
      // Never send a server-provided error body to a coding agent's terminal.
      if (error instanceof ZommaError && error.status)
        throw new Error(
          "Zomma returned HTTP " + error.status + ". Check workspace permissions and connection settings.",
        )
      throw error
    }
  })
}

async function configure(origin, args, files, print) {
  const baseURL = origin + "/api/v1"
  const call = sessionClient(origin)
  const { state, save } = files
  const goal = args.target && digest(JSON.stringify(args.target))
  const wantsKey = args.allowAsk || args.actions.length > 0
  if (
    (args.org && state.org && args.org !== state.org) ||
    (args.portal && state.portal && args.portal !== state.portal) ||
    (goal && (state.target || state.portal) && goal !== state.target)
  )
    throw new Error(
      "A different account or connection is configured here. Choose a separate file with --output.",
    )
  if (wantsKey && !(args.target || args.portal || state.portal))
    throw new Error("Choose a connection with --url, --app or --portal.")
  if (wantsKey && !state.appKey) await files.prepareProject()
  const access = await files.read(files.workspace)
  let personal = access?.ZOMMA_API_KEY
  let token
  if (!personal || (wantsKey && !state.appKey)) {
    token = await signIn(call, files, args, print)
    if (!token) return
    token = await workspace(call, files, args, token, print)
    if (!token) return
    if (!personal) personal = await issue(call, files, token)
  }
  const client = zomma({ baseURL, apiKey: personal })
  const me = await client.workspace()
  if (me.org?.id !== state.org || me.user?.id !== state.user || me.apiKeyId !== state.personalKey?.id)
    throw new Error("Could not verify the project's workspace key.")
  const result = {
    workspace: state.org,
    workspace_env: files.workspace,
    api_credits: me.apiCredits,
    workspace_key_expires: state.personalKey.expires,
  }
  if (!state.portal && !args.portal && args.target) {
    if (!state.request && !args.new) {
      const found = (await client.portals()).filter((p) =>
        args.target.url
          ? p.url === args.target.url
          : p.app_name === args.target.app_name && p.device_id === args.target.device_id,
      )
      if (found.length)
        return print({
          ...result,
          status: "choose_connection",
          portals: found.map(({ id, name }) => ({ id, name })),
          next: "Confirm the account. Replace the URL and context with --portal ID or use --new to create a separate connection.",
        })
    }
    state.request ??= randomUUID()
    state.target = goal
    await save()
    const connected = await client.connect(args.target, { requestId: state.request })
    state.portal = connected.id
    // Dispatch can fail before the service allocates a task ID. Preserve
    // those states for follow-up even if GET has no task to return yet.
    state.discovery = { map: publicStatus(connected.map), eval: publicStatus(connected.eval) }
    await save()
  }
  const portal = args.portal || state.portal
  if (!portal) {
    delete state.session
    await save()
    return print({
      ...result,
      status: "workspace_ready",
      next: "Use the workspace file for REST or MCP. Add --url or --portal to connect an application.",
    })
  }
  if (!opaque.test(portal)) throw new Error("Invalid portal ID.")
  const account = client.portal(portal)
  const info = await account.info()
  info.map ??= state.discovery?.map
  info.eval ??= state.discovery?.eval
  if (info.id !== portal) throw new Error("The server returned a different connection.")
  state.portal = portal
  await save()
  const actions = (info.actions || [])
    .filter((item) => item.available)
    .map(({ name, version, effect }) => ({ name, version, effect }))
  Object.assign(result, {
    portal_id: portal,
    specialist_id: info.specialist_id,
    web_url: info.web_url,
    mcp_url: account.mcpURL,
    openapi_url: account.openapiURL,
    map: publicStatus(info.map),
    eval: publicStatus(info.eval),
    actions,
  })
  // An eval may need an unrelated input while the connection is ready.
  const needsLogin = info.map?.state === "needs_login" || info.eval?.state === "needs_login"
  if (needsLogin) result.login_setup_url = info.login_setup_url || info.web_url
  if (wantsKey) {
    const grant = { portal_id: portal, actions: args.actions, allow_ask: args.allowAsk }
    if (state.appKey && JSON.stringify(grant) !== JSON.stringify(state.appKey.grant))
      throw new Error(
        "Kept the existing key permissions. Choose a different file with --output for new permissions.",
      )
    if (!state.appKey) {
      if (!args.actions.every((ref) => actions.some((a) => a.name === ref.name && a.version === ref.version)))
        return print({
          ...result,
          status: result.login_setup_url ? "needs_login" : "waiting_for_actions",
          next: result.login_setup_url
            ? "Give the account owner login_setup_url to authorize access privately. Then check the map again."
            : "Check mapping, then repeat setup with an available --action name@version.",
        })
      // A user may have changed Git tracking during browser approval.
      await files.prepareProject()
      await issue(call, files, token, grant)
    }
  }
  if (state.appKey) {
    const app = await files.read(files.project)
    if (
      !app ||
      app.PORTAL_ID !== portal ||
      !app.ZOMMA_API_KEY?.startsWith("zpp_" + state.appKey.id.slice(4) + ".")
    )
      throw new Error("The app file no longer matches this connection. Kept the existing key.")
    await zomma({ baseURL, apiKey: app.ZOMMA_API_KEY }).portal(portal).schema()
    Object.assign(result, {
      app_env: args.envFile,
      app_key_expires: state.appKey.expires,
      grant: state.appKey.grant,
    })
    delete state.session
    await save()
  }
  const status = result.login_setup_url ? "needs_login" : info.map?.state || (actions.length ? "ready" : "connected")
  const next = result.login_setup_url
    ? "Ask the account owner to connect the login privately at login_setup_url, then check setup again."
    : status === "ready"
      ? state.appKey
        ? "Use the verified app key from app_env."
        : "Pin the required versions with --action name@version."
      : ["running", "queued", "starting"].includes(status)
        ? "Check again with the same command. No need to reconnect."
        : "Inspect the map task and its evidence with the workspace key before continuing."
  print({ ...result, status, next })
}
