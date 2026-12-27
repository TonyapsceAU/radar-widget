# Supernatural Power Radar

A browser-based dashboard for comparing fictional factions, branches, and ranks using interactive 2D and 3D radar visualizations. Edit the underlying metrics and scores in the built-in editor, then save the workspace locally or export it as files.

## Features

- Compare up to the configured number of faction / branch / rank profiles.
- View enabled metrics, drill into a metric's submetrics, or expand all enabled submetrics.
- Switch between 2D and 3D views. The 3D view displays rank layers, a floor radar scale, and hover details for individual nodes.
- Edit scores, metrics, factions, branches, and ranks in the editor.
- Adjust the chart title and system limits from **⋯ → 設定**.
- Switch between light and dark themes.
- Resize the chart canvas by dragging its bottom-right corner; the chart size is saved in this browser.
- Save changes to the local workspace and export data as a directory, a merged JSON file, an image, or a PDF.

## Run locally

This is a static web application and does not require a build step or package installation. Serve the project root over HTTP; opening `index.html` directly with `file://` can prevent the browser from loading the JSON data.

With Python installed, run this from the project directory:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a modern browser. Chart.js and jsPDF are loaded from a CDN, so the first load and export features that use those libraries require an internet connection.

## Using the dashboard

1. Choose a faction, branch, and rank in each comparison card. Add or remove profiles as needed.
2. Use the metric filters to choose which main metrics appear in the chart. The minimum enabled count is configurable.
3. Click a main metric in 2D to inspect its submetrics. Use **展開全部子指標** to compare every submetric for enabled metrics.
4. Click **3D 模式** to view the rank layers. Drag the 3D canvas to rotate it. Hover a node to see its metric, value, profile, and rank, along with its projection onto the floor radar.
5. Open **編輯器** to change scores, metrics, or faction definitions. Unsaved data changes enable the editor's **Save** and **Discard** actions.
6. Use **⋯** for theme, import, export, and system settings.

## Data layout

The default workspace is loaded from `data/`:

- `data/radar-manifest.json` lists the metric file and faction files.
- `data/metrics.json` defines main metrics and their submetrics.
- `data/factions/*.json` defines faction names, branches, ranks, descriptions, colors, and rank heights.
- `data/scores/*.json` stores scores by branch, rank, and metric.
- `data/system-config.json` defines the chart title, limits, and default comparison profiles.

Scores are organized as `branches.<branchId>.classes.<classId>.metrics`. Each metric can contain a score value and a `subMetrics` map keyed by submetric ID. Definitions and score data are linked by IDs; keep IDs consistent when editing JSON manually.

The **Settings** dialog updates the active workspace's title and limits. It does not modify the source file under `data/`. To share the updated configuration, export the workspace.

## Storage and exports

The app stores the editable workspace and UI preferences in this browser's `localStorage`. Workspace data is saved when you use **Save** in the editor or update system settings. Resizing and theme preferences are stored separately. Clearing browser storage removes local edits and saved preferences.

The **⋯** menu provides:

- **匯出（資料夾）** — write the workspace as separate JSON files where the browser supports directory access.
- **合併匯出（單一 JSON）** — download the workspace as one JSON bundle.
- **匯出（圖片）** and **匯出（PDF）** — export the chart view.
- **匯入** — load a JSON file and reload the app. Import replaces or updates the stored workspace according to the shape of the selected JSON; export a backup before importing important data.

## Reset local data

To remove all app data and preferences saved by this site, open the browser developer console on the app page and run:

```js
localStorage.clear();
location.reload();
```

This only clears storage for the current site in the current browser profile. It does not change the JSON files in `data/`.

## Project structure

```text
css/       Stylesheets and theme tokens
data/      Default metrics, system configuration, factions, and scores
js/        Dashboard, chart, editor, state, and storage modules
index.html Application entry point
Readme.md  User guide
dev.md     Development notes
```
