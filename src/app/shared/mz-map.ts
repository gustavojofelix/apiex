import { Component, computed, input, output, signal } from '@angular/core';
import { MZ_MAP_SIZE, MZ_PROJECTION, MZ_PROVINCE_PATHS } from '../core/geo/mz-provinces';
import { TranslatePipe } from '../core/i18n/i18n';

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** One-hue ramp, light to dark: more is darker. Provinces without data stay neutral. */
const RAMP = ['#cce3fd', '#84b9f3', '#338ced', '#1b64be', '#0e3d7e'];
const EMPTY = '#ececec';
const CITY = 'Maputo (Cidade)';
const CITY_AT: GeoPoint = { latitude: -25.97, longitude: 32.57 };

const { lon0, lat0, kx, ky, pad } = MZ_PROJECTION;

function project(point: GeoPoint): { x: number; y: number } {
  return { x: pad + (point.longitude - lon0) * kx, y: pad + (lat0 - point.latitude) * ky };
}

const SHAPES = Object.entries(MZ_PROVINCE_PATHS).map(([name, path]) => ({ name, path }));

/**
 * Map of Mozambique by province. As a choropleth it shades each province by
 * `values`; with `pick` it lets the user click a location instead.
 */
@Component({
  selector: 'app-mz-map',
  imports: [TranslatePipe],
  template: `
    <div class="frame" (pointerleave)="hovered.set(null)">
      <svg
        [attr.viewBox]="'0 0 ' + size.width + ' ' + size.height"
        role="group"
        [attr.aria-label]="'Mapa de Moçambique por província' | t"
        [class.pick]="pick()"
        (click)="onPick($event)"
      >
        @for (shape of shapes; track shape.name) {
          <path
            [attr.d]="shape.path"
            [attr.fill]="fill(shape.name)"
            [class.selected]="selected() === shape.name"
            [attr.tabindex]="pick() ? null : 0"
            [attr.role]="pick() ? null : 'button'"
            [attr.aria-label]="label(shape.name)"
            [attr.aria-pressed]="pick() ? null : selected() === shape.name"
            (pointermove)="hover(shape.name, $event)"
            (focus)="hovered.set({ name: shape.name, x: 12, y: 12 })"
            (blur)="hovered.set(null)"
            (click)="choose(shape.name)"
            (keydown.enter)="choose(shape.name)"
            (keydown.space)="choose(shape.name); $event.preventDefault()"
          />
        }
        @if (!pick()) {
          <!-- The capital is too small to draw to scale: a marker stands for it. -->
          <circle
            class="city"
            [attr.cx]="city.x"
            [attr.cy]="city.y"
            r="6"
            [attr.fill]="fill(cityName)"
            [class.selected]="selected() === cityName"
            tabindex="0"
            role="button"
            [attr.aria-label]="label(cityName)"
            [attr.aria-pressed]="selected() === cityName"
            (pointermove)="hover(cityName, $event)"
            (focus)="hovered.set({ name: cityName, x: 12, y: 12 })"
            (blur)="hovered.set(null)"
            (click)="choose(cityName)"
            (keydown.enter)="choose(cityName)"
            (keydown.space)="choose(cityName); $event.preventDefault()"
          />
        }
        @for (point of projected(); track $index) {
          <circle class="point" [attr.cx]="point.x" [attr.cy]="point.y" r="3.5" />
        }
        @if (markerAt(); as m) {
          <circle class="marker" [attr.cx]="m.x" [attr.cy]="m.y" r="6" />
        }
      </svg>

      @if (hovered(); as h) {
        <div class="tip" [style.left.px]="h.x" [style.top.px]="h.y">
          <strong>{{ h.name }}</strong>
          @if (!pick()) {
            <span>{{ format()(values()[h.name] ?? 0) }}</span>
          }
        </div>
      }
    </div>

    @if (!pick()) {
      <div class="legend" aria-hidden="true">
        <span>{{ format()(0) }}</span>
        <span class="swatch" [style.background]="empty"></span>
        @for (color of ramp; track color) {
          <span class="swatch" [style.background]="color"></span>
        }
        <span>{{ format()(max()) }}</span>
      </div>
    }
    <p class="credit">© OpenStreetMap contributors · geoBoundaries</p>
  `,
  styles: `
    :host {
      display: block;
    }
    .frame {
      position: relative;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      max-height: 620px;
    }
    path,
    .city {
      stroke: var(--white);
      stroke-width: 1.2;
      stroke-linejoin: round;
      cursor: pointer;
      outline: none;
    }
    .pick path {
      fill: #dfe3e8;
      cursor: crosshair;
    }
    path:hover,
    path:focus-visible,
    .city:hover,
    .city:focus-visible {
      stroke: var(--ink);
      stroke-width: 1.6;
    }
    .selected {
      stroke: var(--ink);
      stroke-width: 2.4;
    }
    .point {
      fill: var(--white);
      stroke: var(--ink);
      stroke-width: 1.4;
      pointer-events: none;
    }
    .marker {
      fill: var(--red);
      stroke: var(--white);
      stroke-width: 2;
      pointer-events: none;
    }
    .tip {
      position: absolute;
      z-index: 1;
      display: flex;
      flex-direction: column;
      padding: 6px 10px;
      border-radius: 8px;
      background: var(--ink);
      color: var(--white);
      font-size: 12px;
      white-space: nowrap;
      pointer-events: none;
      transform: translate(12px, 12px);
    }
    .legend {
      display: flex;
      align-items: center;
      gap: 2px;
      margin-top: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .legend span:first-child {
      margin-right: 6px;
    }
    .legend span:last-child {
      margin-left: 6px;
    }
    .swatch {
      width: 26px;
      height: 10px;
      border-radius: 2px;
    }
    .credit {
      margin-top: 6px;
      font-size: 10px;
      color: var(--muted);
    }
  `,
})
export class MzMap {
  /** Amount per province name (as in the catalog). */
  readonly values = input<Record<string, number>>({});
  /** How to print an amount in the tooltip and legend. */
  readonly format = input<(value: number) => string>(String);
  readonly points = input<GeoPoint[]>([]);
  readonly selected = input<string | null>(null);
  readonly provinceClick = output<string>();

  /** Location-picker mode: a click reports coordinates instead of selecting a province. */
  readonly pick = input(false);
  readonly marker = input<GeoPoint | null>(null);
  readonly picked = output<GeoPoint>();

  protected readonly size = MZ_MAP_SIZE;
  protected readonly shapes = SHAPES;
  protected readonly ramp = RAMP;
  protected readonly empty = EMPTY;
  protected readonly cityName = CITY;
  protected readonly city = project(CITY_AT);
  protected readonly hovered = signal<{ name: string; x: number; y: number } | null>(null);

  protected readonly max = computed(() => Math.max(0, ...Object.values(this.values())));
  protected readonly projected = computed(() => this.points().map(project));
  protected readonly markerAt = computed(() => {
    const marker = this.marker();
    return marker ? project(marker) : null;
  });

  protected fill(name: string): string {
    const value = this.values()[name] ?? 0;
    const max = this.max();
    if (value <= 0 || max <= 0) return EMPTY;
    return RAMP[Math.min(RAMP.length - 1, Math.floor((value / max) * RAMP.length))];
  }

  protected label(name: string): string {
    return this.pick() ? name : `${name}: ${this.format()(this.values()[name] ?? 0)}`;
  }

  protected hover(name: string, event: PointerEvent): void {
    const frame = (event.currentTarget as Element).closest('.frame')!.getBoundingClientRect();
    this.hovered.set({ name, x: event.clientX - frame.left, y: event.clientY - frame.top });
  }

  protected choose(name: string): void {
    if (!this.pick()) this.provinceClick.emit(name);
  }

  protected onPick(event: MouseEvent): void {
    if (!this.pick()) return;
    const box = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    // The drawing keeps its aspect ratio and is centred in the element.
    const scale = Math.min(box.width / this.size.width, box.height / this.size.height);
    const x = (event.clientX - box.left - (box.width - this.size.width * scale) / 2) / scale;
    const y = (event.clientY - box.top - (box.height - this.size.height * scale) / 2) / scale;
    this.picked.emit({
      latitude: Number((lat0 - (y - pad) / ky).toFixed(4)),
      longitude: Number((lon0 + (x - pad) / kx).toFixed(4)),
    });
  }
}
