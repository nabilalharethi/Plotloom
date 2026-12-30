# Plotloom

Plotloom is a browser-based analysis workspace for CSV, TSV and JSON tables. Combine a sales file with a product or market lookup, calculate measures, compare periods, then open the source records behind a pivot cell. A separate chart editor supports nine chart types and annotated image exports. Calculations run locally.

[Download the source ZIP](https://github.com/nabilalharethi/Plotloom/archive/refs/heads/main.zip) and extract it. Open **dist/index.html** in a modern browser. No installation, account, API key or build step is required.

## Try the dashboard

The default workbook contains 2,160 simulated monthly retail records in SEK across five Nordic markets. Each row represents a month, category, market and channel.

1. Choose **2025 vs 2024** in the period menu. Revenue grew 18.37% while profit grew 16.89%.
2. Select the **Sum of Profit** card. Set **Calculate** to **Ratio %** and **Divide by** to **Revenue**. The resulting margin fell from 31.30% to 30.91%. The change is measured in percentage points.
3. Choose **Channel** under **Rows** and select **Online**. See how the margin changes across the dashboard. Use **Undo** to step back.
4. Open **Full pivot**. Choose a value to inspect the matching records in **Data**. The **Chart** tab uses the same filters and has independent field mappings.
5. Under **Dataset**, choose **Join data** and **Try sample teams**. Preview the matches on Market, then apply the join. Choose **Sales team** under **Rows** to compare regions.

[Read the analysis guide](docs/analysis.md) for formulas, missing values, join rules, export scope, design references and worked examples.

![Streamgraph showing six genres of simulated music listening between 1990 and 2025.](docs/music.svg)

## Make your first chart

1. Choose **Import data** and select a file or paste a table. For a quick example, use the data below.
2. Select **Chart** and open **All charts** to find a view that suits your question. Set the horizontal field, measure, grouping and aggregation under **Data mapping**.
3. Hover or tap to inspect values. Select legend entries to hide or restore groups. Drag the handles below the chart to narrow the range. Keyboard users can focus the plot and move with the left and right keys.
4. Use **Style** to change the title, subtitle, source, palette, grid and curve smoothing. Choose **Annotate** and select a position for a note.
5. Choose **Export**. PNG produces a 2,400-pixel-wide image. SVG keeps vector paths and text editable. A Plotloom project saves the data and settings for later. Open it again with **Import data**.

```csv
Year,Mode,Trips
2023,Bus,1200
2023,Train,860
2024,Bus,1300
2024,Train,1180
2025,Bus,1210
2025,Train,1550
```

These example trip counts are fictional. Use **Line** to see when train trips overtook bus trips. Use **Area** to see how total ridership changed. **Data** opens the full table for searching and editing.

## Explore a real comparison

Select **Dataset** and choose **PlotWitness · Outcomes**. Two layouts of a multiple-choice experiment each produced 277 correct responses out of 1,024. The smallest ribbon connects the 19 cases that were correct in both. Each of the two crossing ribbons represents 258 cases.

![Two layouts with equal scores. The flow labels show 489 unchanged incorrect, 258 gained, 258 lost and 19 unchanged correct.](docs/outcomes.svg)

The two PlotWitness examples use aggregate counts from the [recorded mT0-small results](https://github.com/nabilalharethi/plotwitness/blob/main/PlotWitness/examples/order/mt0-small.csv). For each language and question ID, a prediction is correct when `answer` equals `expected`. The flow compares rotations 0 and 3. The heatmap uses all four rotations across 16 languages and 64 questions. The music, transport and rental datasets are simulated.

## Choose a view

| Question | View | Reading the chart |
| --- | --- | --- |
| When did groups diverge? | Line | Compare positions on the same vertical scale. Missing group values break a line. |
| How did the mix change? | Stream | Compare the thickness of each band. The center floats. |
| How big was the total? | Area | Read the upper boundary and individual layer thicknesses. |
| Which categories are largest? | Bar or Dot | Compare lengths from zero or align points by height. |
| Are two measurements related? | Scatter | Each point is one observation. Repeated positions are retained. |
| Where are high values concentrated? | Heatmap | Darker cells represent higher values within the visible range. |
| When did each group peak? | Ridge | Compare the profiles on a common scale. |
| How do two sets of categories overlap? | Flow | Map the source and destination categories. Use a numeric weight or row count. |

The editor draws on [*Beautiful Visualization*](https://www.oreilly.com/library/view/beautiful-visualization/9781449379889/) (Julie Steele and Noah Iliinsky, eds., O’Reilly, 2010). Chapter 2 informed the question-based chart guide and stacked time series. Chapter 4 informed the use of hue for groups and lightness for quantitative cells. Chapter 12 inspired the weighted ribbons. Chapter 14 informed the heatmap comparison. All chart geometry is generated from the selected data.

## Data handling and limits

- Use a header row with distinct field names, a JSON array of records or a JSON array of rows starting with headers. ISO dates such as `2025-03` and `2025-03-01` are ordered by elapsed time on continuous axes. Category order follows the first occurrence. Semicolon-delimited files support decimal commas.
- Files must be under 10 MB, with up to 25,000 rows, 100 columns and 400,000 cells. The Chart editor supports up to 16 groups. Flow supports 14 source categories. Bar and heatmap support up to 300 and 500 visible positions respectively. Scatter supports 6,000 points. Other views support 6,000 visible positions.
- Missing X fields and invalid measures are omitted and reported. Empty group combinations use zero in Stream, Area and Ridge. Choose **Row count** for records without a numeric weight. For wide tables with comparable numeric measures, choose **All numeric columns**.
- A note is positioned relative to the plot. Changing the chart type, mapping, visible groups or range clears the note. Undo restores the previous state.
- The editor keeps session history in memory. Export your project before refreshing or closing the page. Source CSV and project exports include the entire current source table, including hidden rows. Filtered CSV includes only matching records and their calculated fields. Pivot CSV includes all matching groups and totals. The CSV export prefixes formula-like text with an apostrophe to reduce accidental spreadsheet evaluation. Use project JSON to retain original cell strings.

## Development

Serve the static directory locally if preferred.

```sh
python3 -m http.server 8080 --directory dist
```

Run the tests from the project root using Node.js 20 or newer.

```sh
node --test
```

The renderer, import and aggregation logic, and SVG export are independent of the UI. The test suite checks all nine geometries, narrow layouts, parsing, aggregation, data omissions, filtering, SVG escaping, the PlotWitness totals, date comparisons, weighted margins, formula parsing, lookup joins and nonadditive pivot totals.

The bundled Inter font subsets are distributed under the [SIL Open Font License](dist/fonts/OFL.txt).

