# Browser Preview performance profile

Profile date: 2026-08-08  
Runtime: Cocos Creator 3.8.8 Browser Preview, local simulation, portrait 390x844 design  
Probe URL: `http://localhost:7456/?debug=1`

## Observed baseline

- Lobby warm baseline: **55.6 FPS**, **0% slow frames**.
- Battle warm window: **53.6 FPS**, **2% slow frames**.
- Browser console/page errors: **0** in the captured windows.
- The DPR fix keeps the CSS frame at **390x844** while rendering internally at **780x1688**, removing the previous half-size/blurred phone layout.

## Combat burst window

- Attached-effect peak: **12/12**; recovered skill-overlay peak: **12/12**; pending overlay peak: **6/12**.
- Projectile peak: **2/10**.
- Effect, skill-overlay and projectile drops/evictions: **0**.
- Adaptive tier remains available to reduce secondary feedback under sustained slow frames; no primary VFX was dropped in the captured burst.
- Post-density smoke in an isolated Preview tab held **59–60 FPS** with **0–1% slow frames** and no console warnings/errors; the dense frame showed secondary silhouettes fanning while logical cell anchors stayed fixed.

## Gate verdict

**CONCERNS, usable for the current vertical slice.** The recovered actors and primary VFX are stable on the phone preview, and dense secondary silhouettes now have a bounded presentation fan. Combat text remains the only observed secondary-pressure item; a long-session soak and the eventual PC build still need a final stress pass.
