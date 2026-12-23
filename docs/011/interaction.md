# WWTRPG-011 · Last Dispatch

Open wireframe.html for the annotated starting layout. The running screen is the review candidate. The wireframe is a sketch.

## Reading the map

The single continuous view follows the extent of observed travel cells. Recenter biases the camera toward the player while keeping known endpoints visible. West is left. Each horizontal step is five feet at the fixed ground elevation. The faint background is a terminal raster, with no terrain meaning. X0 through X12 are the bounds of this specific contract. Cells start unknown except for the player and visible paths. Observed floor stays dim in the current session when no longer selectable. Reload, import and campaign change clear that memory. Current entities and the crossing disappear when no longer reported.

| Mark | Meaning and interaction |
|---|---|
| @ | Brass Key. Inspect the current player view. |
| . | Projected route cell. A bright dot offers a walk. A dim dot is remembered floor outside the current choices. |
| ? | Unknown. Blank positions outside the lane convey no terrain. |
| > or < | Previewed path with the destination highlighted. Confirm Walk to commit. |
| C | Carbon Copy at the counter, displayed immediately below the X0 position when present. Inspect the request, accept, close retrieval or deliver as offered. |
| + or / | Closed or open crossing between X6 and X7, only when the worker reports the door. Open is offered for the cleared door. |
| % and ! | Shelf adjacent to X12 when objects are observed. Each ! entry represents one pouch. The mark and selection indicator distinguish them. |

The renderer never reads the module contents or portable state to populate the map. It uses the existing filtered view and fixed B3 display conventions. The lane extent, crossing edge, counter and shelf offsets are specific to this adventure. There is no projected wall list, broader terrain, orientation metadata or general visibility history. Do not infer other geometry. Generalizing these bindings requires the separate contract process.

## Pointer walkthrough

1. Start as Brass Key. Click C and inspect the clerk. Read the notebook. Choose Accept job.
2. Select X6. The arrows preview six cells. Walk 30 ft. Select + and open the cleared door.
3. Select X12, confirm Walk, then select %. Inspect the plain cord and red wax marks in turn. Take the red wax pouch.
4. Select X6 and walk, then do the same at X0. The yard and the annex round policy are both visible. Select C and close retrieval.
5. Select C again and deliver. The receipt names Brass Key, the parcel leaves inventory, and the wallet goes from 7 to 27 caps.

## Keyboard walkthrough

Use Tab to reach the funding selector and the start control. Use P then A at the counter. Press Right six times, Enter, O to target the door, O again to open. Press Right six times, Enter. Use B to target the shelf, 2 then 1 to inspect, T to take. Press Left six times and Enter. Repeat that sequence once. Use P then C to close and P then D to deliver. W confirms a selected route. Escape closes the target. G opens Commands, R recenters, I inspects, S saves, F opens Files. Tab and Enter activate ordinary controls. Each action has a pointer control.

## Controls and state

Selection, local inspection and file operations do not charge time. The action menu resolves one current offered intent. Stale or unavailable targets cannot authorize a new action. Results use returned views. The time preview is specific to the accepted ten-minute close and exchanges. The current log is transient. The full campaign journal remains private. An interrupted action permits exact retry or inspection. The existing confirmed switch, manual save, recovery promotion, export and validated import semantics apply unchanged.

The former global action button is now inside the selected target menu. The old scene list is created only for its visible target. The 011 migration of the B3 player harness and the specialist probe now select a glyph before pressing its action. No legacy assertions were removed. Tests instrument only disposable profiles. Owner usability review remains separate from automated verification.
