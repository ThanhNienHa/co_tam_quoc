# Asset tools

`sync-recovered-runtime.ps1` copies the complete recovered runtime bundle tree beside a Cocos build. The active game should load a bundle only when the match/event needs it and release it afterward.

The bundle tree intentionally remains in its original `cc.config.json`, `import/`, and `native/` layout so UUID relationships are not flattened.

## Web build

From PowerShell in this folder, run:

```powershell
.\build-web.ps1
```

The script uses the installed Cocos Creator 3.8.8 editor, starts at `Main.scene`, and writes the release to `build/web-desktop`. `web-build-config.json` keeps the exported build settings at the phone portrait design resolution (720x1558). If the editor account service is unavailable, open the project in the editor once and run the same script again after the editor finishes loading.

## TypeScript diagnostics

Run the project-scoped Cocos check from PowerShell:

```powershell
npm run typecheck
```

The root `tsconfig.json` includes only game scripts and excludes generated native/build trees, so CMake helper files cannot pollute editor diagnostics.

## Recovered skill audit

Run `npm run audit:skills` after changing a Q/E/R kit, overlay or projectile mapping. It validates every actor timeline against the recovered Spine manifest, checks every actor-specific overlay cue and verifies the three ranged basic projectile families before Preview.

## Cocos MCP and Preview

With the project open in Cocos Creator, Funplay MCP autostarts from `funplay-cocos-mcp.config.json` and exposes the current local endpoint (normally `http://127.0.0.1:8766/` in this checkout). Use the MCP browser Preview URL for visual checks; use `http://127.0.0.1:7457` for the emitted Web Desktop build served by `npm run web:preview`.
