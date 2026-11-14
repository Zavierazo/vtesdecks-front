import { DecimalPipe } from '@angular/common'
import { ChangeDetectionStrategy, Component, input } from '@angular/core'
import { TranslocoPipe } from '@jsverse/transloco'
import { NgbTooltip } from '@ng-bootstrap/ng-bootstrap'

@Component({
  selector: 'app-achievement-points-shield',
  templateUrl: './achievement-points-shield.component.html',
  styleUrl: './achievement-points-shield.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, TranslocoPipe, NgbTooltip],
})
export class AchievementPointsShieldComponent {
  readonly points = input.required<number>()
  readonly focusable = input(false)
}
