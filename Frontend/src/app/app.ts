import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Toaster } from './shared/ui/feedback/toast';
import { DemoSwitcher } from './demo/demo-switcher';

@Component({
  imports: [RouterOutlet, Toaster, DemoSwitcher],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}
