# Working with Plotloom

## Did higher sales improve profitability?

In **Nordic retail**, select **2025 vs 2024**. Each year covers 720 simulated records, with one row per month, category, market and channel. Currency values are in SEK. For a shortcut, open `dist/index.html#compare` in a browser. Use `#margin` to start at the profit margin.

| Measure | 2024 | 2025 | Change |
| --- | ---: | ---: | ---: |
| Revenue | 12,144,439 | 14,375,745 | +18.37% |
| Profit | 3,801,401 | 4,443,477 | +16.89% |
| Profit / Revenue | 31.30% | 30.91% | −0.39 percentage points |

Select **Profit** under **Field**, then **Ratio %** under **Calculate** and **Revenue** under **Divide by**. Under **Rows**, choose **Channel**. In the simulated data, online margin fell from 31.59% to 30.24% while the in-store margin rose from 30.94% to 31.74%. Select a channel to compare its monthly values with the previous year. This comparison identifies where a change occurred. Explaining why would require more evidence.

## Inspect the records

- Select a ranked bar to filter. Select it again to clear. Shift-click to combine categories. The ranking keeps the unselected groups visible for context and honors all other filters.
- On a trend, drag across multiple points or select one point. Use the arrow keys to inspect and Enter to filter. The time selector supports original dates, months, quarters and years. The three-point mean uses three consecutive displayed observations. A missing measurement breaks the window.
- Open **Filter** for exact values, ranges or blank checks. Within a field, any selected value matches. Across fields, every rule must pass. Applying a second rule to a field replaces its first rule. Select a filter chip to edit it or its close icon to remove it.
- Select a body cell or row total in **Pivot** to open the corresponding **Data** rows. The compact dashboard shows the first six rows and columns. Full pivot pages show up to 40 rows and 12 columns. All totals include groups on other pages.
- The sample's Furniture × Sweden cell for all dates has 72 records and revenue of 3,113,882 SEK. Click it and check the row count. The source row numbers remain stable when filtering the current table.
- **Profile** reports field type, missing and distinct values, minimum, median and maximum over matching rows. Only numeric columns have medians. Text bounds use the sort order of their labels.

## Enrich a table

Use **Join data** on Dashboard, Pivot or Data and paste a lookup or select a CSV, TSV or JSON file. The optional sales team example is simulated.

1. Choose the keys. Plotloom trims data at import and then matches text exactly, including case and leading zeros. Use `01` consistently if it identifies a different item from `1`. Empty keys never match. Each nonempty key in the lookup must occur only once.
2. Check the preview across the entire source. A **left join** keeps every source row and leaves unmatched fields empty. An **inner join** retains matching rows only. Plotloom blocks duplicate lookup keys and a join with no matches.
3. Choose the fields to add. Name conflicts receive a numeric suffix. Applying the join creates a single combined source table, preserving the existing filters and recalculating any formulas. Undo restores the previous table during this session.

Joins are materialized. An exported project contains the resulting table, including added columns. There is no live connection to the lookup file. For an inner join, keep the original file if you will need discarded rows later.

## Choose a calculation

**New field** computes one number per record. Enter `[Revenue] - [Cost]` and compare the result with Profit. Field names are case-sensitive. Use the insertion buttons when a name contains a closing bracket. Expressions allow numbers, prior calculated fields, parentheses and arithmetic with `+`, `-`, `*` and `/`. Blanks, nonnumeric inputs and division by zero return blank. Formulas run in creation order. Edit an earlier formula to update its dependants. Remove fields from newest to oldest.

**Calculate** summarizes rows after filtering. Row count includes every record. Count and Distinct on a field omit blanks. Numeric summaries skip missing values and keep zeros. Empty pivot combinations display a dash. Rank bars have a zero baseline. Purple or the selected palette marks positive cell magnitudes, orange marks negatives, and labels retain the sign.

**Ratio %** divides two sums over the rows with both values present. For example, two rows with profits of 30 and 30 on sales of 100 and 300 yield a total margin of 60 / 400 = 15%. Averaging the two individual margins would give 20%. A zero total denominator leaves a blank result. Median, mean, distinct counts and ratios are recalculated from matching records at each total.

**Year comparisons** use a date field on the horizontal axis. A full-year selection holds all other filters constant and compares the months present in the selected year with the same months in the prior year. A missing prior month suppresses the headline change. This check is at month level and cannot establish completeness within a month. Ordinary changes divide the difference by the absolute prior value. A zero baseline yields no relative change. Ratios display percentage-point differences.

## Save and share

| Export | Contents |
| --- | --- |
| Plotloom project | Entire current source, formulas, filters, selected view, chart mappings and styling. Reopen using Import data. Earlier chart projects are supported. |
| Source CSV | All columns and rows of the current source, including joined fields, before calculated fields or filters. |
| Filtered CSV | Records passing the shared filters, with calculated fields. Search text, chart legend and zoom are local display controls. |
| Pivot CSV | All matching pivot groups and recomputed totals, including other pages. Ratios are numeric percentages. |
| PNG and SVG | Chart artwork with title, filter context, source and any note. |
| Print or save PDF | Dashboard or current pivot page through the browser print dialog. For wide tables use landscape or export the pivot CSV. |

Projects and source exports can contain rows that are currently hidden. Check the export type before sharing. Work is in memory until you export. The undo stack and table search are session-only. Project files have a 36 MB limit. Each input table must be under 10 MB, up to 25,000 rows, 100 columns and 400,000 cells. Derived fields count toward these limits. Use up to 20 calculated fields. Pivot CSV output is limited to 400,000 cells. Narrow wide pivots with filters first.

## Design references

The reading lists from [Visual Cinnamon](https://www.visualcinnamon.com/resources/learning-data-visualization/books/) and [Information is Beautiful](https://informationisbeautiful.net/visualizations/dataviz-books) informed the selection. The following are design decisions in Plotloom.

| Reference | Application |
| --- | --- |
| *Beautiful Visualization*, edited by Julie Steele and Noah Iliinsky | Organize chart choices around the analytical question, including composition, flow and comparison. |
| *Visualization Analysis and Design*, Tamara Munzner | Coordinate overview, selection and detail. One filter state connects the chart, pivot and record table. |
| *Show Me the Numbers*, Stephen Few | Use aligned numeric columns, distinct margins and explicit totals so readers can verify quantities. |
| *Beautiful Evidence*, Edward Tufte | Place small trend lines beside headline values. Each sparkline has its own vertical scale and shows shape. Compare magnitude through the numbers and the labeled main axis. |
| *Information Visualization: Perception for Design*, Colin Ware | Use aligned positions and lengths for comparison. Back color intensity with signed numeric labels. |

[Tableau filter actions](https://help.tableau.com/current/pro/desktop/en-us/actions_filter.htm) and [calculation types](https://help.tableau.com/current/pro/desktop/en-us/calculations_calculatedfields_understand_types.htm) provided interaction benchmarks. Plotloom currently works on a local materialized table. Future work includes reusable dashboard layouts, a larger query engine, live data connectors and collaborative workbooks.
