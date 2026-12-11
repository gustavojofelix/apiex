import { Component, computed, input } from '@angular/core';

export interface ChartRow {
  label: string;
  value: number;
  /** The value as the reader should see it (formatted, with unit). */
  display: string;
}

/**
 * Horizontal bars, one per category, value written beside each bar.
 * One hue: the bars compare a single measure.
 */
@Component({
  selector: 'app-bar-list',
  template: `
    <ul>
      @for (row of rows(); track row.label) {
        <li [title]="row.label + ': ' + row.display">
          <span class="label">{{ row.label }}</span>
          <span class="track"><span class="bar" [style.width.%]="(row.value / max()) * 100"></span></span>
          <span class="value">{{ row.display }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: minmax(90px, auto) minmax(60px, 1fr) auto;
      gap: 12px 12px;
      align-items: center;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 13.5px;
    }
    li {
      display: contents;
    }
    .label {
      color: var(--ink-2);
    }
    .track {
      height: 10px;
    }
    .bar {
      display: block;
      height: 100%;
      min-width: 2px;
      border-radius: 0 4px 4px 0;
      background: #2370cd;
      transition: width 0.5s ease-out;
    }
    li:hover .bar {
      background: #184f95;
    }
    .value {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
  `,
})
export class BarList {
  readonly rows = input.required<ChartRow[]>();
  protected readonly max = computed(() => Math.max(1, ...this.rows().map((row) => row.value)));
}

/** Vertical bars along a time axis; the exact value shows on hover or keyboard focus. */
@Component({
  selector: 'app-column-chart',
  template: `
    <ol [attr.aria-label]="label()">
      @for (row of rows(); track row.label) {
        <li tabindex="0" [attr.aria-label]="row.label + ': ' + row.display">
          <span class="tip">{{ row.display }}</span>
          <span class="bar" [class.zero]="!row.value" [style.height.%]="(row.value / max()) * 100"></span>
          <span class="tick">{{ row.label }}</span>
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: flex;
      align-items: flex-end;
      gap: 2px;
      height: 170px;
      margin: 28px 0 24px;
      padding: 0;
      border-bottom: 1px solid var(--line-strong);
      list-style: none;
    }
    li {
      position: relative;
      display: flex;
      flex: 1;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      height: 100%;
      min-width: 0;
      outline: none;
    }
    .bar {
      width: min(26px, 68%);
      min-height: 2px;
      border-radius: 4px 4px 0 0;
      background: #2370cd;
      transition: height 0.5s ease-out;
    }
    .bar.zero {
      background: var(--line-strong);
    }
    li:hover .bar,
    li:focus-visible .bar {
      background: #184f95;
    }
    .tick {
      position: absolute;
      top: 100%;
      margin-top: 6px;
      font-size: 11px;
      color: var(--muted);
      white-space: nowrap;
    }
    .tip {
      display: none;
      position: absolute;
      top: -26px;
      z-index: 1;
      padding: 2px 8px;
      border-radius: 6px;
      background: var(--ink);
      color: var(--white);
      font-size: 12px;
      white-space: nowrap;
    }
    li:hover .tip,
    li:focus-visible .tip {
      display: block;
    }
  `,
})
export class ColumnChart {
  readonly rows = input.required<ChartRow[]>();
  /** Accessible name: what the chart shows. */
  readonly label = input.required<string>();
  protected readonly max = computed(() => Math.max(1, ...this.rows().map((row) => row.value)));
}
