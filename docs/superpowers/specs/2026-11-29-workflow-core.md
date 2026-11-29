# Workflow planning and material demand

The browser and WOW Edge function use byte-identical copies of `workflow-core.js` and `workflow-materials-core.js`. Both export CommonJS modules for Node tests. Browser and Edge script imports expose `WowWorkflowCore` and `WowWorkflowMaterialsCore`. These modules accept data and return detached results. The authenticated service owns publication, source capture, membership checks, persistence, assignment and notification.

## Graphs

`validateGraph(graph)` returns `{ok,errors}` for publication or execution. A graph has 2–64 nodes and at most 128 edges. Node IDs and recipient IDs contain up to 128 ASCII letters, digits, dots, underscores, colons or hyphens and begin with a letter or digit. Labels allow 160 UTF-16 code units. Layout coordinates are finite numbers between −100,000 and 100,000. Layout never determines execution order.

Exactly one start reaches every node. A finish has no outgoing edge. Each other nondecision has one unconditional edge. A decision evaluates its outgoing edges in the order they occur in `graph.edges`. It requires at least one distinct boolean fact followed by a final `otherwise` edge. Supported facts are `materialsUnresolved` and `hasMaterials`. An encountered fact must be an actual boolean. Multiple routes may converge on a node because each run follows one path. Cycles, executable predicates, extra action properties, and disconnected nodes fail publication.

Tasks, material reviews and notifications require 1–32 distinct selectors. `owner` selects all eligible current owners. `account` and `department` use stable workspace identifiers. The service resolves overlapping selectors to eligible people when it activates a task. The pure preview returns selectors and performs no delivery.

| Function | Result |
| --- | --- |
| `template(key, labels?)` | New editable graph. Keys are general, hardware, sofa, kitchen, retail and bedroom. Optional labels map stable node IDs to localized text. Presets initially assign the owner and use the manual trigger. |
| `preview(graph, facts)` | `{ok,errors,steps}`. Each step has `id,type,label,recipients`. Invalid input returns an empty path. |
| `nextNodeId(graph, nodeId, facts)` | ID of the immediate successor, or null at a finish. Invalid graphs, IDs or required facts throw. |

## Recipes and quantities

`seedRecipe(product)` extracts physical rows from `product.costing.materials` for review. The local row ID identifies a component inside its recipe. Only the explicit `catalogId` links to a shared raw material. A draft starts with blank variant, yield and yield unit.

`validateRecipe(recipe,catalog)` checks a recipe for acceptance, including unique catalog membership and matching units. Omitting the catalog checks only structural and physical input fields. The service authenticates the workspace and verifies the typed product. For acceptance, it supplies the workspace catalog or performs equivalent checks inside its transaction.

Positive input quantities use ordinary decimal strings with at most 18 integer digits and six fractional digits. For example, `"6.5"` denotes six and a half units. Exponents, signs, numeric JSON quantities, zero and excess precision fail validation. Only the legacy costing seed converts previously stored numeric values into reviewable decimal text.

For every line and component, the core computes planned quantity × component quantity ÷ recipe yield with scaled integers. It rounds the final result upward to the next millionth of the component unit when division has a remainder. The consolidated total sums those individual line requirements exactly. Two pieces at 6.5 m plus one at 8 m require 21 m. Each line retains its physical recipe inputs, including the yield and accepted revision.

Units match as exact, case-sensitive tokens of up to 48 characters. Capture adapters use `pc` for physical item counts. Consistently approved tokens such as `m`, `m²`, `m³`, `kg`, pieces, rolls or sheets work without a conversion. The core reports a catalog mismatch or incompatible yield unit for other combinations. A future material-specific conversion would need an independently verified factor and its own pinned revision.

## Accepted source snapshots

`snapshotOrder({workspaceId,sourceKind,sourceId,sourceRevision,lines,recipes,catalog,overrides})` uses the service's captured inputs. Keep source and product IDs typed. Number 7 and string "7" identify different products and sources. Source revisions are positive safe integers. A work request may contain up to 500 lines, and a recipe may contain up to 256 components. Empty lines are valid for a task-only request.

For each source line, the core selects the highest pinned accepted revision matching workspace, typed product and exact variant. Duplicate records at that revision are ambiguous. `base` is an explicit model-wide variant. A missing match produces an unresolved line. A one-order override uses `{lineId,recipe}`, must match that line's typed product and variant, and receives the source revision as its local version. The output records `override:true` on the affected line. Persist the snapshot made from the accepted input. Reopening a run or displaying totals reads this snapshot even after later recipe or catalog edits.

The result contains price-free line snapshots, component requirements and unresolved reasons tied to the applicable line and component IDs. Repeated line IDs or component IDs exclude all competing rows. If one catalog link is unresolved, verified sibling components still contribute their known quantities. A duplicate catalog ID remains unresolved even when the labels or units differ.

`aggregateOrders(snapshots)` accepts snapshots from a single workspace and groups by catalog ID and exact unit. Each total drills down through source kind, typed source ID, revision, line, typed model, variant, component and quantity. It de-duplicates equal source revisions, takes the newest selected revision for an amended source, and excludes inconsistent snapshots at that newest revision with a visible conflict. Duplicate or malformed stored component activations are also flagged. Both APIs return `availability:'unknown'`. The existing finished-item stock and receipts do not establish raw-material balances.

Run the pure contracts and Edge/browser parity checks with `node --test tests/workflow-core.test.cjs tests/workflow-materials-core.test.cjs`.
