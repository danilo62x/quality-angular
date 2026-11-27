import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '../../components/ui/icon-base.component';
import { FormFieldComponent } from '../../components/ui/form-field.component';
import { UiService } from '../../core/services/ui.service';
import { QmsService } from '../../core/services/qms.service';
import { usePageTitle } from '../../core/page-title';
import { activeLang } from '../../lib/lang';
import { pluralKey } from '../../lib/i18n';

const SUBJECTS = ['supplier', 'audit', 'certificate', 'other'] as const;

type FieldName = 'name' | 'company' | 'email' | 'subject' | 'message';

@Component({
  selector: 'app-contact-page',
  standalone: true,
  imports: [ReactiveFormsModule, TranslocoModule, IconComponent, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16" *transloco="let t">
      <header class="max-w-2xl">
        <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('contact.eyebrow') }}</p>
        <h1 class="mt-2 text-title-sm font-bold text-heading sm:text-title-md">{{ t('contact.title') }}</h1>
        <p class="mt-3 text-muted">{{ t('contact.subtitle') }}</p>
      </header>

      <div class="mt-10 grid gap-8 lg:grid-cols-5">
        <div class="min-w-0 lg:col-span-3">
          <div class="surface-card rounded-2xl border border-themed p-6 shadow-theme-sm md:p-8">
            <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-5">
              <div class="grid gap-5 sm:grid-cols-2">
                <app-form-field
                  name="name"
                  [control]="form.controls.name"
                  [label]="t('contact.form.name')"
                  [placeholder]="t('contact.form.namePlaceholder')"
                  [errorText]="errorText('name')"
                />
                <app-form-field
                  name="company"
                  [control]="form.controls.company"
                  [label]="t('contact.form.company')"
                  [placeholder]="t('contact.form.companyPlaceholder')"
                  [errorText]="errorText('company')"
                />
              </div>
              <div class="grid gap-5 sm:grid-cols-2">
                <app-form-field
                  name="email"
                  type="email"
                  [control]="form.controls.email"
                  [label]="t('contact.form.email')"
                  [placeholder]="t('contact.form.emailPlaceholder')"
                  [errorText]="errorText('email')"
                />
                <app-form-field
                  name="subject"
                  control-type="select"
                  [control]="form.controls.subject"
                  [label]="t('contact.form.subject')"
                  [errorText]="errorText('subject')"
                >
                  <option value="">{{ t('contact.form.subjectPlaceholder') }}</option>
                  @for (s of subjects; track s) {
                    <option [value]="s">{{ t('contact.subjects.' + s) }}</option>
                  }
                </app-form-field>
              </div>
              <app-form-field
                name="message"
                control-type="textarea"
                [control]="form.controls.message"
                [label]="t('contact.form.message')"
                [rows]="5"
                [placeholder]="t('contact.form.messagePlaceholder')"
                [errorText]="errorText('message')"
              />

              <div class="space-y-1.5">
                <label class="flex cursor-pointer items-start gap-2.5 text-sm text-body">
                  <input type="checkbox" formControlName="accept" class="mt-0.5 h-4 w-4 shrink-0 rounded border-themed accent-brand-500" />
                  <span class="min-w-0">{{ t('contact.form.accept') }}</span>
                </label>
                @if (acceptError()) {
                  <p class="text-xs text-error-500">{{ t('validation.accept') }}</p>
                }
              </div>

              <button
                type="submit"
                [disabled]="submitting()"
                class="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-60"
              >
                <app-icon name="send" [size]="16" />
                {{ t('contact.form.submit') }}
              </button>
            </form>
          </div>
        </div>

        <aside class="min-w-0 space-y-5 lg:col-span-2">
          <div class="surface-card rounded-2xl border p-5">
            <h2 class="text-sm font-semibold text-heading">{{ t('contact.channelsTitle') }}</h2>
            <ul class="mt-4 space-y-4">
              @for (c of channels; track c.labelKey) {
                <li class="flex gap-3">
                  <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                    <app-icon [name]="c.icon" [size]="18" />
                  </span>
                  <div class="min-w-0">
                    <p class="text-xs text-muted">{{ t(c.labelKey) }}</p>
                    <p class="text-sm font-medium break-words text-heading">{{ c.value }}</p>
                  </div>
                </li>
              }
            </ul>
          </div>

          <div class="surface-card rounded-2xl border p-5">
            <h2 class="text-sm font-semibold text-heading">{{ t('contact.orgTitle') }}</h2>
            <dl class="mt-4 space-y-3 text-sm">
              <div>
                <dt class="text-xs text-muted">{{ t('contact.orgName') }}</dt>
                <dd class="text-body">{{ qms.organization().name }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted">{{ t('contact.orgDoc') }}</dt>
                <dd class="text-body">{{ qms.organization().cnpj }}</dd>
              </div>
              <div>
                <dt class="text-xs text-muted">{{ t('contact.orgScope') }}</dt>
                <dd class="text-body">{{ qms.organization().scope }}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  `,
})
export class ContactPageComponent {
  qms = inject(QmsService);
  private fb = inject(FormBuilder);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly subjects = SUBJECTS;
  protected readonly submitting = signal(false);

  protected readonly channels = [
    { icon: 'mail', labelKey: 'contact.channels.email', value: 'qualidade [arroba] conforme.com.br' },
    { icon: 'phone', labelKey: 'contact.channels.phone', value: '(11) 4002-8922' },
    { icon: 'map-pin', labelKey: 'contact.channels.address', value: this.qms.organization().unit },
  ];

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    company: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    subject: ['', Validators.required],
    message: ['', [Validators.required, Validators.minLength(10)]],
    accept: [false, Validators.requiredTrue],
  });

  constructor() {
    usePageTitle('contact.title');
  }

  protected acceptError() {
    const c = this.form.controls.accept;
    return c.invalid && (c.touched || c.dirty);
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
    this.ui.notifySuccess(this.transloco.translate('contact.success'));
    this.form.reset();
    this.submitting.set(false);
  }
}
