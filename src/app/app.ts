import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { OverlayHost } from './shared/overlay';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, OverlayHost],
  template: `<router-outlet /><app-overlay-host />`,
})
export class App {}
