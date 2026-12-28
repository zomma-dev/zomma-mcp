/** Private CLI state and a single-purpose dotenv file for the application. */
import { spawnSync } from "node:child_process"
import { createHash, randomUUID } from "node:crypto"
import { constants } from "node:fs"
import { lstat, mkdir, open, realpath, rename, rm, writeFile } from "node:fs/promises"
import { homedir } from "node:os"
import { dirname, isAbsolute, join, relative, sep } from "node:path"
import { parseEnv } from "node:util"

export const digest = (value) => createHash("sha256").update(value).digest("hex")

function git(cwd, ...args) {
  const run = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] })
  if (run.error || run.signal) throw new Error("Install Git so setup can check the project’s secret files.")
  return run
}

async function existing(path) {
  try {
    const info = await lstat(path)
    if (!info.isFile() || info.nlink !== 1) throw new Error("Setup only uses regular, unlinked files.")
    return info
  } catch (error) {
    if (error.code === "ENOENT") return null
    throw error
  }
}

async function readPrivate(path) {
  if (!(await existing(path))) return
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const stat = await handle.stat()
    if (
      !stat.isFile() ||
      stat.nlink !== 1 ||
      (process.platform !== "win32" && (stat.uid !== process.getuid() || stat.mode & 0o077))
    ) {
      throw new Error("Use an owner-only file for Zomma secrets (chmod 600).")
    }
    return await handle.readFile("utf8")
  } finally {
    await handle.close()
  }
}

function inside(parent, path) {
  const rel = relative(parent, path)
  return !isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep)
}

async function projectRoot(cwd) {
  const tree = git(cwd, "rev-parse", "--show-toplevel")
  if (tree.status === 0) return realpath(tree.stdout.trim())
  // An inaccessible repository (e.g. unsafe ownership) must never look
  // like a new project where a .gitignore alone would suffice.
  let folder = cwd
  while (!process.env.GIT_DIR && !process.env.GIT_WORK_TREE) {
    try {
      await lstat(join(folder, ".git"))
      break
    } catch (error) {
      if (error.code !== "ENOENT") throw error
      if (dirname(folder) === folder) return
      folder = dirname(folder)
    }
  }
  throw new Error("Could not verify this Git worktree.")
}

// A second coding agent can start while the first is waiting for approval.
// Serialize by project, and recover an interrupted process on the next run.
async function claim(lock) {
  try {
    await writeFile(lock, String(process.pid), { flag: "wx", mode: 0o600 })
  } catch (error) {
    if (error.code !== "EEXIST") throw error
    const pid = Number(await readPrivate(lock))
    if (Number.isSafeInteger(pid) && pid > 0) {
      try {
        process.kill(pid, 0)
      } catch (check) {
        if (check.code === "ESRCH") {
          await rm(lock)
          return writeFile(lock, String(process.pid), { flag: "wx", mode: 0o600 })
        }
      }
    }
    throw new Error("Another Zomma setup is already in progress for this project.")
  }
}

export async function withSetupFiles(origin, envFile, run) {
  if (!/^\.env(?:\.[A-Za-z0-9_-]+)*$/.test(envFile) || /\.(example|sample|template|dist)$/i.test(envFile))
    throw new Error("Choose a private dotenv file in this directory, such as .env.zomma.")
  const cwd = await realpath(process.cwd())
  const root = await projectRoot(cwd)
  const home = await realpath(homedir())
  const profile = digest(JSON.stringify([origin, cwd, envFile])).slice(0, 32)
  const dir = join(home, ".config", "zomma", "projects", profile)
  if (inside(root || cwd, dir))
    throw new Error("Run setup from a project outside the Zomma configuration directory.")
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const info = await lstat(dir)
  if (
    (await realpath(dir)) !== dir ||
    !info.isDirectory() ||
    (process.platform !== "win32" && (info.uid !== process.getuid() || info.mode & 0o077))
  )
    throw new Error("Zomma’s local configuration must be a private directory.")
  const lock = join(dir, "setup.lock")
  await claim(lock)
  try {
    return await run(await profileFiles(origin, envFile, dir, cwd, root))
  } finally {
    await rm(lock, { force: true })
  }
}

async function profileFiles(origin, envFile, dir, cwd, root) {
  const file = join(dir, "setup.json")
  const workspace = join(dir, "workspace.env")
  const project = join(cwd, envFile)
  const state = JSON.parse((await readPrivate(file)) || "{}")
  async function save() {
    const temp = join(dir, randomUUID())
    try {
      await writeFile(temp, JSON.stringify(state), { flag: "wx", mode: 0o600 })
      await rename(temp, file)
    } finally {
      await rm(temp, { force: true })
    }
  }
  async function prepareProject() {
    if (await existing(project))
      throw new Error(
        "Kept the existing " + envFile + ". Use --env-file .env.zomma-local for a separate key.",
      )
    if (root) {
      const tracked = git(cwd, "ls-files", "--error-unmatch", "--", envFile)
      if (tracked.status !== 1) throw new Error("Choose an untracked dotenv file. No key was written.")
      if (git(cwd, "check-ignore", "--quiet", "--", envFile).status === 0) return
    }
    const ignore = join(cwd, ".gitignore")
    await existing(ignore)
    const handle = await open(
      ignore,
      constants.O_CREAT | constants.O_RDWR | constants.O_APPEND | constants.O_NOFOLLOW,
      0o644,
    )
    try {
      const contents = await handle.readFile("utf8")
      if (!contents.split(/\r?\n/).includes("/" + envFile))
        await handle.appendFile((contents && !contents.endsWith("\n") ? "\n" : "") + "/" + envFile + "\n")
    } finally {
      await handle.close()
    }
    if (root && git(cwd, "check-ignore", "--quiet", "--", envFile).status !== 0)
      throw new Error("Ignore " + envFile + " in this Git worktree before continuing.")
  }
  return {
    state,
    workspace,
    project,
    save,
    prepareProject,
    async read(path) {
      const raw = await readPrivate(path)
      if (!raw) return
      const values = parseEnv(raw)
      if (values.ZOMMA_API_URL !== origin + "/api/v1")
        throw new Error("This key belongs to a different API host.")
      return values
    },
    async write(path, secret, portal) {
      if (!new RegExp("^" + (portal ? "zpp_" : "zpa_") + "[a-f0-9]{32}\\.[a-zA-Z0-9_-]{43}$").test(secret))
        throw new Error("The server returned an invalid key.")
      await writeFile(
        path,
        "ZOMMA_API_URL=" +
          origin +
          "/api/v1\n" +
          (portal ? "PORTAL_ID=" + portal + "\n" : "") +
          "ZOMMA_API_KEY=" +
          secret +
          "\n",
        { flag: "wx", mode: 0o600 },
      )
    },
  }
}
