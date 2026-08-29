import { readFileSync, writeFileSync, unlinkSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { execSync } from "node:child_process"

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..")

function readEnv(filePath) {
    try {
        return Object.fromEntries(
            readFileSync(filePath, "utf8")
                .split("\n")
                .filter((line) => line.includes("=") && !line.startsWith("#"))
                .map((line) => line.split("=").map((s) => s.trim())),
        )
    } catch {
        return {}
    }
}

const env = readEnv(resolve(root, "docker.env"))
const appName = env["COMPOSE_PROJECT_NAME"]

if (!appName || appName === "APP_NAME") process.exit(0)

console.log(`\n  ┌─────────────────────────────────────────┐`)
console.log(`  │  Initializing project: ${appName.padEnd(16)}│`)
console.log(`  └─────────────────────────────────────────┘\n`)

const targets = ["package.json", "index.html"]

for (const file of targets) {
    const filePath = resolve(root, file)
    const updated = readFileSync(filePath, "utf8").replaceAll("APP_NAME", appName)
    writeFileSync(filePath, updated)
    console.log(`  ✓  Renamed APP_NAME → ${appName} in ${file}`)
}

// Remove postinstall from package.json and write it back
const pkgPath = resolve(root, "package.json")
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"))
delete pkg.scripts.postinstall
writeFileSync(pkgPath, JSON.stringify(pkg, null, 4) + "\n")
console.log(`  ✓  Removed postinstall hook from package.json`)

unlinkSync(fileURLToPath(import.meta.url))
console.log(`  ✓  Deleted scripts/init.js`)

try {
    const branch = execSync("git rev-parse --abbrev-ref HEAD", { cwd: root }).toString().trim()
    execSync("git checkout --orphan _init", { cwd: root, stdio: "pipe" })
    execSync("git add -A", { cwd: root, stdio: "pipe" })
    execSync(`git commit -m "chore: init ${appName}"`, { cwd: root, stdio: "pipe" })
    execSync(`git branch -D ${branch}`, { cwd: root, stdio: "pipe" })
    execSync(`git branch -m ${branch}`, { cwd: root, stdio: "pipe" })
    console.log(`  ✓  Reset git history — 1 clean commit`)
    console.log(`\n  Project ready. Happy coding!`)
    console.log(`  ⚠  Run: git push --force-with-lease origin ${branch}\n`)
} catch {
    console.log(`  ⚠  Couldn't reset git history — run manually:`)
    console.log(`       git checkout --orphan _init`)
    console.log(`       git add -A`)
    console.log(`       git commit -m "chore: init ${appName}"`)
    console.log(`       git branch -D main && git branch -m main`)
    console.log(`       git push --force-with-lease origin main\n`)
}
