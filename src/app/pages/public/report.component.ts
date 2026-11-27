import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '../../components/ui/icon-base.component';
import { SwitchToggleComponent } from '../../components/ui/switch-toggle.component';
import { FormFieldComponent } from '../../components/ui/form-field.component';
import { UiService } from '../../core/services/ui.service';
import { QmsService } from '../../core/services/qms.service';
import { usePageTitle } from '../../core/page-title';
import { activeLang } from '../../lib/lang';
import { pluralKey } from '../../lib/i18n';
import type { NcSeverity } from '../../core/data/types';

const SEVERITIES: NcSeverity[] = ['baixa', 'media', 'alta', 'critica'];

/** Prazo sugerido por severidade — quanto mais grave, menos tempo. */
const DUE_BY_SEVERITY: Record<NcSeverity, number> = { critica: 15, alta: 30, media: 45, baixa: 60 };

const FLOW_STEPS = ['received', 'analysed', 'planned', 'verified'] as const;

type FieldName = 'title' | 'description' | 'processId' | 'severity' | 'location' | 'name' | 'email';

@Component({
  selector: 'app-report-page',
  standalone: true,
  imports: [ReactiveFormsModule, TranslocoModule, IconComponent, SwitchToggleComponent, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (created(); as created) {
        <div class="mx-auto max-w-2xl px-4 py-16 sm:px-6 lg:px-8">
          <div class="surface-card rounded-2xl border p-8 text-center shadow-theme-sm">
            <span class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-success-50 text-success-600 dark:bg-success-500/15">
              <app-icon name="check-circle" [size]="30" />
            </span>
            <h1 class="mt-6 text-xl font-bold text-heading">{{ t('report.successTitle') }}</h1>
            <p class="mt-2 text-sm text-muted">{{ t('report.successDesc', { code: created }) }}</p>
            <p class="mt-4 rounded-xl border border-dashed border-themed px-4 py-3 text-sm text-body">
              {{ anonymous() ? t('report.successAnonymous') : t('report.successIdentified') }}
            </p>
            <button
              type="button"
              (click)="reset()"
              class="focus-ring mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="plus" [size]="16" />
              {{ t('report.another') }}
            </button>
          </div>
        </div>
      } @else {
        <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <header class="max-w-2xl">
            <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('report.eyebrow') }}</p>
            <h1 class="mt-2 text-title-sm font-bold text-heading sm:text-title-md">{{ t('report.pageTitle') }}</h1>
            <p class="mt-3 text-muted">{{ t('report.subtitle') }}</p>
          </header>

          <div class="mt-10 grid gap-8 lg:grid-cols-5">
            <div class="min-w-0 lg:col-span-3">
              <div class="surface-card rounded-2xl border border-themed p-6 shadow-theme-sm md:p-8">
                <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-5">
                  <app-form-field
                    name="title"
                    [control]="form.controls.title"
                    [label]="t('report.form.title')"
                    [placeholder]="t('report.form.titlePlaceholder')"
                    [errorText]="errorText('title')"
                  />
                  <app-form-field
                    name="description"
                    control-type="textarea"
                    [control]="form.controls.description"
                    [label]="t('report.form.description')"
                    [rows]="5"
                    [placeholder]="t('report.form.descriptionPlaceholder')"
                    [errorText]="errorText('description')"
                  />
                  <div class="grid gap-5 sm:grid-cols-2">
                    <app-form-field
                      name="processId"
                      control-type="select"
                      [control]="form.controls.processId"
                      [label]="t('report.form.process')"
                      [errorText]="errorText('processId')"
                    >
                      @for (p of qms.processes(); track p.id) {
                        <option [value]="String(p.id)">{{ p.name }}</option>
                      }
                    </app-form-field>
                    <app-form-field
                      name="severity"
                      control-type="select"
                      [control]="form.controls.severity"
                      [label]="t('report.form.severity')"
                      [errorText]="errorText('severity')"
                    >
                      @for (s of severities; track s) {
                        <option [value]="s">{{ t('severities.' + s) }}</option>
                      }
                    </app-form-field>
                  </div>
                  <app-form-field
                    name="location"
                    [control]="form.controls.location"
                    [label]="t('report.form.location')"
                    [placeholder]="t('report.form.locationPlaceholder')"
                    [errorText]="errorText('location')"
                  />

                  <!-- Anexo — a demonstração guarda apenas o nome do arquivo. -->
                  <div>
                    <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('report.form.attachment') }}</span>
                    <label class="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-themed px-4 py-6 text-center transition hover:border-brand-400">
                      <app-icon name="paperclip" [size]="20" class="text-brand-500" />
                      <span class="text-sm text-body">{{ attachment() ?? t('report.form.attachmentCta') }}</span>
                      <span class="text-xs text-muted">{{ t('report.form.attachmentHint') }}</span>
                      <input type="file" class="hidden" (change)="onFile($event)" />
                    </label>
                    @if (attachment()) {
                      <button
                        type="button"
                        (click)="attachment.set(null)"
                        class="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-error-500"
                      >
                        <app-icon name="trash" [size]="13" />
                        {{ t('report.form.removeAttachment') }}
                      </button>
                    }
                  </div>

                  <!-- Anonimato — quando ligado, o autor nem chega a ser gravado. -->
                  <div class="rounded-xl border border-themed p-4">
                    <div class="flex items-start justify-between gap-4">
                      <div class="min-w-0">
                        <p class="text-sm font-medium text-heading">{{ t('report.form.anonymous') }}</p>
                        <p class="mt-0.5 text-xs text-muted">{{ t('report.form.anonymousHint') }}</p>
                      </div>
                      <app-switch-toggle [checked]="anonymous()" (changed)="setAnonymous($event)" />
                    </div>

                    @if (!anonymous()) {
                      <div class="mt-4 grid gap-5 sm:grid-cols-2">
                        <app-form-field
                          name="name"
                          [control]="form.controls.name"
                          [label]="t('report.form.name')"
                          [placeholder]="t('report.form.namePlaceholder')"
                          [errorText]="errorText('name')"
                        />
                        <app-form-field
                          name="email"
                          type="email"
                          [control]="form.controls.email"
                          [label]="t('report.form.email')"
                          [placeholder]="t('report.form.emailPlaceholder')"
                          [errorText]="errorText('email')"
                        />
                      </div>
                    }
                  </div>

                  <button
                    type="submit"
                    [disabled]="submitting()"
                    class="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-60"
                  >
                    <app-icon name="send" [size]="16" />
                    {{ t('report.form.submit') }}
                  </button>
                </form>
              </div>
            </div>

            <aside class="min-w-0 space-y-5 lg:col-span-2">
              <div class="surface-card rounded-2xl border p-5">
                <h2 class="text-sm font-semibold text-heading">{{ t('report.side.flowTitle') }}</h2>
                <ol class="mt-4 space-y-4">
                  @for (key of flowSteps; track key; let index = $index) {
                    <li class="flex gap-3">
                      <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-xs font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
                        {{ index + 1 }}
                      </span>
                      <p class="text-sm text-muted">{{ t('report.side.' + key) }}</p>
                    </li>
                  }
                </ol>
              </div>

              <div class="surface-card rounded-2xl border p-5">
                <h2 class="flex items-center gap-2 text-sm font-semibold text-heading">
                  <app-icon name="shield" [size]="16" class="text-brand-500" />
                  {{ t('report.side.privacyTitle') }}
                </h2>
                <p class="mt-2 text-sm text-muted">{{ t('report.side.privacyDesc') }}</p>
              </div>

              <div class="rounded-2xl border border-warning-200 bg-warning-50/60 p-5 dark:border-warning-500/30 dark:bg-warning-500/10">
                <h2 class="flex items-center gap-2 text-sm font-semibold text-heading">
                  <app-icon name="alert-triangle" [size]="16" class="text-warning-600" />
                  {{ t('report.side.urgentTitle') }}
                </h2>
                <p class="mt-2 text-sm text-muted">{{ t('report.side.urgentDesc') }}</p>
              </div>
            </aside>
          </div>
        </div>
      }
    </ng-container>
  `,
})
export class ReportPageComponent {
  qms = inject(QmsService);
  private fb = inject(FormBuilder);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly String = String;
  protected readonly severities = SEVERITIES;
  protected readonly flowSteps = FLOW_STEPS;

  protected readonly anonymous = signal(false);
  protected readonly attachment = signal<string | null>(null);
  protected readonly created = signal<string | null>(null);
  protected readonly submitting = signal(false);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.minLength(5)]],
    description: ['', [Validators.required, Validators.minLength(20)]],
    processId: [String(this.qms.processes()[0]?.id ?? 1), Validators.required],
    severity: ['media', Validators.required],
    location: ['', [Validators.required, Validators.minLength(3)]],
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.required, Validators.email]],
  });

  constructor() {
    usePageTitle('report.pageTitle');
  }

  protected setAnonymous(value: boolean) {
    this.anonymous.set(value);
    // Anônimo dispensa nome e e-mail — nem chegam a ser exigidos no formulário.
    const nameCtrl = this.form.controls.name;
    const emailCtrl = this.form.controls.email;
    if (value) {
      nameCtrl.clearValidators();
      emailCtrl.clearValidators();
    } else {
      nameCtrl.setValidators([Validators.required, Validators.minLength(3)]);
      emailCtrl.setValidators([Validators.required, Validators.email]);
    }
    nameCtrl.updateValueAndValidity();
    emailCtrl.updateValueAndValidity();
  }

  protected onFile(event: Event) {
    const input = event.target as HTMLInputElement;
    this.attachment.set(input.files?.[0]?.name ?? null);
  }

  protected errorText(field: FieldName): string {
    this.lang();
    const control = this.form.controls[field];
    const errors = control.errors;
    if (!errors) return '';
    if (errors['required']) return this.transloco.translate('validation.required');
    if (errors['email']) return this.transloco.translate('validation.email');
    if (errors['minlength']) {
      const min = errors['minlength'].requiredLength as number;
      return this.transloco.translate(pluralKey('validation.min', min, this.lang()), { count: min });
    }
    return '';
  }

  protected submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const values = this.form.getRawValue();
    const severity = values.severity as NcSeverity;
    const attachment = this.attachment();
    const nc = this.qms.openNc({
      title: values.title,
      description: values.description + (attachment ? '\n\n' + this.transloco.translate('report.attached', { file: attachment }) : ''),
      processId: Number(values.processId),
      origin: 'publico',
      severity,
      location: values.location,
      evidence: attachment ?? this.transloco.translate('report.noAttachment'),
      openedById: null,
      anonymous: this.anonymous(),
      dueInDays: DUE_BY_SEVERITY[severity],
    });
    this.ui.notifySuccess(this.transloco.translate('report.success', { code: nc.code }));
    this.created.set(nc.code);
    this.submitting.set(false);
  }

  protected reset() {
    this.created.set(null);
    this.attachment.set(null);
    this.form.reset({
      title: '',
      description: '',
      processId: String(this.qms.processes()[0]?.id ?? 1),
      severity: 'media',
      location: '',
      name: '',
      email: '',
    });
  }
}
