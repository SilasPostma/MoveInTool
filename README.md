# MoveInTool

A furniture layout planner for a new apartment (a 1-bedroom top-floor corner unit).
It shows the traced floorplan and your own furniture at real sizes in a 2D plan editor and a 3D view, both working on the same data.

**Live:** https://silaspostma.github.io/MoveInTool/

## Run it

```bash
npm install
npm run dev
```

Then open http://localhost:5173. Pushing to `main` builds and deploys the site to GitHub Pages.

## What it does
- **2D plan:** drag furniture around. It snaps to walls and other furniture and shows live distances (cm) to what's around it. Rotate with R / Q / E or the ⟳ handle. Shift-click selects several pieces. Click a door to open or close it.
- **Checks:** red means an overlap with a wall, a fixed element or another piece. Orange means a piece is in a door swing or blocks cabinet doors/drawers. The dashed zone in front of cabinets is the space their doors need.
- **3D:** a cut-away overview, or a first-person walk-through at standing (160 cm) or seated (110 cm) eye height. Press E or click to open/close doors, curtains and blinds. A time-of-day slider moves the sun along its mid-April path; at night every lamp glows.
- **Layout variants:** save several layouts, undo/redo, and export/import them as JSON. The ⋯ menu also saves the active variant as a 3D model (`.glb`, true size in metres), with full rooms or as a dollhouse. Everything is saved automatically in the browser (localStorage).
- **Sizes:** you can correct any piece's dimensions in the inspector. ✓ means confirmed, ≈ means estimated.
- **Catalog:** your own furniture plus over 40 ideas in the same cozy style, all with rendered previews: dining tables and chairs, bookcases, cabinets, desks, lamps, plants, mirrors, rugs, room dividers, IKEA KALLAX and a docked Roomba. Any piece can be placed as often as you like (Ctrl+D duplicates). The PAX wardrobe is there as one piece and as two loose parts (wide, and narrow with the mirror).
- **Scalable pieces** (⇲): tables, shelves, cabinets, desks, rugs and dividers have size sliders. Each copy keeps its own size.
- **Colours and options:** catalog pieces such as rugs, chairs, lamp shades and plant pots have colour swatches. Options include the living room rug's pattern (Berber or Persian), KALLAX versions (1×2 to 5×5), finishes and inserts, the sofa footstool side, the TV unit's tall cabinet side, the bed headboard and see-through shelving.
- **Styling:** most pieces have a *Styled* switch that adds books, plants, pillows, a monitor and so on (S toggles it for the selection).

## Sharing designs
With Firebase configured, signing in is required. Without it the app only saves in the browser.

One-time setup:
1. Create a project at https://console.firebase.google.com (the free Spark plan is enough).
2. **Authentication** → enable *Email/Password*. Under *Users*, add one user per person as `name@moveintool.example.com`; they sign in with just `name`.
3. **Authentication** → *Settings* → *User actions*: turn off *Enable create (sign-up)*.
4. **Firestore Database** → create it, then paste `firestore.rules` into *Rules* (it lists the allowed users' UIDs).
5. **Project settings** → *Your apps* → add a web app, and copy `apiKey`, `authDomain`, `projectId` and `appId` into `src/cloud/config.ts`.

How sharing works:
- Edits stay in your browser until you press **Publish**. Publishing over an existing design asks you to tick a box first.
- Published designs show up for everyone, with who published them. Your unpublished changes are never overwritten; **Revert** discards them.
- Only the person who published a variant can change, rename or delete it. Others duplicate it and edit their copy.
- Notes belong to a variant and are shared when you publish it.
- Deleting a published design removes it for everyone, after a tick.
- The sign-in protects the published designs. The site's own code, including the floorplan, can still be downloaded by anyone.

## Where things live
- `src/model/apartment.ts`: walls, doors, windows, kitchen, radiators and so on, traced from the floorplan. Uses cm; x runs east, y runs south from the window wall.
- `src/model/owned.ts`: your own furniture (dimensions, 3D shape, styling).
- `src/model/catalog.ts`: the catalog ideas. `src/model/parts.ts` has the shared building blocks (books, plants, statues, palette, colour swatches).
- `src/three/`: the 3D scene (apartment, furniture, outside view, sun and sky, catalog previews).
- `src/model/defaultLayout.ts`: the two default layouts (Variant 1 and Variant 2).
