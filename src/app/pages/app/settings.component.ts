import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { TabsComponent, type TabItem } from '../../components/ui/tabs.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { SwitchToggleComponent } from '../../components/ui/switch-toggle.component';
import { BadgeComponent } from '../../components/ui/badge.component';
import { usePageTitle } from '../../core/page-title';
import { LANGUAGES } from '../../core/transloco-loader';
import { AuthService } from '../../core/services/auth.service';
import { UiService } from '../../core/services/ui.service';
import { QmsService } from '../../core/services/qms.service';
import { personById, roleById } from '../../core/data/query';
import { usePlural } from '../../lib/i18n';
import type { Organization, Process } from '../../core/data/types';

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

const ICON_CHOICES = ['factory', 'briefcase', 'truck', 'wrench', 'shield-check', 'users', 'package', 'sliders'];

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule, TranslocoModule, PageHeaderComponent, TabsComponent, IconComponent, AvatarComponent, SwitchToggleComponent, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('settings.pageTitle')"
        [subtitle]="t('settings.pageSubtitle')"
        [crumbs]="[{ label: t('brand'), href: '/app', icon: 'shield-check' }, { label: t('settings.pageTitle') }]"
        [hasAction]="false"
      />

      <app-tabs [tabs]="tabs(t)" [value]="tab()" (onChange)="tab.set($event)">
        @switch (tab()) {
          @case (0) {
            <div class="surface-card max-w-2xl rounded-2xl border p-6">
              <div class="flex items-center gap-4">
                <span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500 text-xl font-bold text-white">
                  {{ initials() }}
                </span>
                <div class="min-w-0">
                  <p class="text-lg font-semibold text-heading">{{ auth.user()?.name ?? t('common.guest') }}</p>
                  <p class="truncate text-sm text-muted">{{ auth.user()?.email ?? '' }}</p>
                </div>
              </div>

              <div class="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="profile-name">{{ t('settings.name') }}</label>
                  <input id="profile-name" [ngModel]="profileName()" (ngModelChange)="profileName.set($event)" [class]="control" />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="profile-email">{{ t('settings.email') }}</label>
                  <input id="profile-email" type="email" [ngModel]="profileEmail()" (ngModelChange)="profileEmail.set($event)" [class]="control" />
                </div>
                <div class="sm:col-span-2">
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="profile-role">{{ t('settings.role') }}</label>
                  <input id="profile-role" [ngModel]="profileRole()" (ngModelChange)="profileRole.set($event)" [class]="control" />
                </div>
              </div>

              <button
                type="button"
                (click)="saveProfile()"
                class="focus-ring mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="check" [size]="16" />
                {{ t('common.save') }}
              </button>
            </div>
          }

          @case (1) {
            <div class="surface-card max-w-3xl rounded-2xl border p-6">
              <div class="grid gap-4 sm:grid-cols-2">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="org-name">{{ t('settings.orgName') }}</label>
                  <input id="org-name" [ngModel]="org().name" (ngModelChange)="patchOrg({ name: $event })" [class]="control" />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="org-doc">{{ t('settings.orgDoc') }}</label>
                  <input id="org-doc" [ngModel]="org().cnpj" (ngModelChange)="patchOrg({ cnpj: $event })" [class]="control" />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="org-site">{{ t('settings.orgSite') }}</label>
                  <input id="org-site" [ngModel]="org().site" (ngModelChange)="patchOrg({ site: $event })" [class]="control" />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="org-unit">{{ t('settings.orgUnit') }}</label>
                  <input id="org-unit" [ngModel]="org().unit" (ngModelChange)="patchOrg({ unit: $event })" [class]="control" />
                </div>
                <div class="sm:col-span-2">
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="org-scope">{{ t('settings.orgScope') }}</label>
                  <textarea id="org-scope" rows="3" [ngModel]="org().scope" (ngModelChange)="patchOrg({ scope: $event })" [class]="control"></textarea>
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="org-policy">{{ t('settings.policyVersion') }}</label>
                  <input id="org-policy" [ngModel]="org().policyVersion" (ngModelChange)="patchOrg({ policyVersion: $event })" [class]="control" />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="org-lead">{{ t('settings.qualityLead') }}</label>
                  <select id="org-lead" [ngModel]="org().qualityLeadId" (ngModelChange)="patchOrg({ qualityLeadId: +$event })" [class]="control">
                    @for (p of qms.people(); track p.id) {
                      <option [value]="p.id">{{ p.name }}</option>
                    }
                  </select>
                </div>
              </div>

              <button
                type="button"
                (click)="saveOrg()"
                class="focus-ring mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="check" [size]="16" />
                {{ t('common.save') }}
              </button>
            </div>
          }

          @case (2) {
            <div class="space-y-6">
              <div class="surface-card rounded-2xl border p-5">
                <h3 class="text-sm font-semibold text-heading">{{ t('settings.newProcess') }}</h3>
                <div class="mt-4 grid gap-4 sm:grid-cols-3">
                  <div class="sm:col-span-1">
                    <label class="mb-1.5 block text-xs font-medium text-muted" for="proc-name">{{ t('settings.processName') }}</label>
                    <input
                      id="proc-name"
                      [ngModel]="newProcessName()"
                      (ngModelChange)="newProcessName.set($event)"
                      [placeholder]="t('settings.processPlaceholder')"
                      [class]="control"
                    />
                  </div>
                  <div>
                    <label class="mb-1.5 block text-xs font-medium text-muted" for="proc-owner">{{ t('settings.processOwner') }}</label>
                    <select id="proc-owner" [ngModel]="newProcessOwnerId()" (ngModelChange)="newProcessOwnerId.set(+$event)" [class]="control">
                      @for (p of qms.people(); track p.id) {
                        <option [value]="p.id">{{ p.name }}</option>
                      }
                    </select>
                  </div>
                  <div>
                    <label class="mb-1.5 block text-xs font-medium text-muted" for="proc-icon">{{ t('settings.processIcon') }}</label>
                    <select id="proc-icon" [ngModel]="newProcessIcon()" (ngModelChange)="newProcessIcon.set($event)" [class]="control">
                      @for (icon of iconChoices; track icon) {
                        <option [value]="icon">{{ icon }}</option>
                      }
                    </select>
                  </div>
                </div>
                <button
                  type="button"
                  [disabled]="newProcessName().trim().length < 3"
                  (click)="addProcess()"
                  class="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
                >
                  <app-icon name="plus" [size]="16" />
                  {{ t('settings.addProcess') }}
                </button>
              </div>

              <ul class="grid gap-4 md:grid-cols-2">
                @for (process of qms.processes(); track process.id) {
                  @let owner = ownerOf(process);
                  <li class="surface-card rounded-2xl border p-5">
                    <div class="flex items-start justify-between gap-3">
                      <div class="flex min-w-0 items-start gap-3">
                        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" [style.background-color]="process.color + '1f'" [style.color]="process.color">
                          <app-icon [name]="process.icon" [size]="18" />
                        </span>
                        <div class="min-w-0">
                          <p class="text-sm font-semibold text-heading">{{ process.name }}</p>
                          <p class="mt-0.5 text-xs text-muted">{{ process.slug }}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        (click)="removeProcess(process)"
                        [attr.aria-label]="t('common.delete')"
                        class="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-error-500"
                      >
                        <app-icon name="trash" [size]="14" />
                      </button>
                    </div>

                    <label class="mt-4 mb-1.5 block text-xs font-medium text-muted" [attr.for]="'owner-' + process.id">{{ t('settings.processOwner') }}</label>
                    <div class="flex items-center gap-2">
                      <app-avatar [src]="owner?.avatar" [name]="owner?.name" size="sm" />
                      <select [id]="'owner-' + process.id" [ngModel]="process.ownerId" (ngModelChange)="qms.updateProcess(process.id, { ownerId: +$event })" [class]="control">
                        @for (p of qms.people(); track p.id) {
                          <option [value]="p.id">{{ p.name }}</option>
                        }
                      </select>
                    </div>
                  </li>
                }
              </ul>
            </div>
          }

          @case (3) {
            <div class="space-y-4">
              @for (standard of qms.standards(); track standard.id) {
                <div class="surface-card rounded-2xl border p-5">
                  <div class="flex flex-wrap items-center gap-3">
                    <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                      <app-icon name="book" [size]="20" />
                    </span>
                    <div class="min-w-0">
                      <h3 class="text-sm font-semibold text-heading">{{ standard.code }}</h3>
                      <p class="text-xs text-muted">{{ standard.name }}</p>
                    </div>
                    <app-badge color="gray">{{ t(pl('settings.clauseCount', standard.clauses.length), { count: standard.clauses.length }) }}</app-badge>
                  </div>
                  <div class="mt-4 flex flex-wrap gap-2">
                    @for (clause of standard.clauses; track clause.code) {
                      <span [title]="clause.title" class="inline-flex items-center gap-1.5 rounded-lg border border-themed px-2.5 py-1 text-xs text-muted">
                        <span class="font-semibold text-body">{{ clause.code }}</span>
                        <span class="hidden max-w-[12rem] truncate sm:inline">{{ clause.title }}</span>
                      </span>
                    }
                  </div>
                </div>
              }
            </div>
          }

          @case (4) {
            <div class="max-w-2xl space-y-6">
              <div class="surface-card rounded-2xl border p-5">
                <div class="flex items-start justify-between gap-4">
                  <div class="min-w-0">
                    <h3 class="text-sm font-semibold text-heading">{{ t('settings.darkMode') }}</h3>
                    <p class="mt-0.5 text-xs text-muted">{{ t('settings.darkModeHint') }}</p>
                  </div>
                  <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
                </div>
              </div>

              <div class="surface-card rounded-2xl border p-5">
                <h3 class="text-sm font-semibold text-heading">{{ t('settings.language') }}</h3>
                <p class="mt-0.5 text-xs text-muted">{{ t('settings.languageHint') }}</p>
                <div class="mt-4 grid gap-2 sm:grid-cols-3">
                  @for (langOption of languages; track langOption.code) {
                    <button
                      type="button"
                      (click)="setLanguage(langOption.code)"
                      [attr.aria-pressed]="lang() === langOption.code"
                      [class]="
                        'flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition ' +
                        (lang() === langOption.code
                          ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                          : 'border-themed text-body hover:text-heading')
                      "
                    >
                      <span aria-hidden="true">{{ langOption.flag }}</span>
                      {{ langOption.label }}
                    </button>
                  }
                </div>
              </div>

              <div class="rounded-2xl border border-error-200 p-5 dark:border-error-500/30">
                <h3 class="text-sm font-semibold text-heading">{{ t('settings.resetTitle') }}</h3>
                <p class="mt-0.5 text-xs text-muted">{{ t('settings.resetHint') }}</p>
                <button
                  type="button"
                  (click)="onReset()"
                  class="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-lg border border-error-300 px-4 text-sm font-medium text-error-600 transition hover:bg-error-50 dark:border-error-500/40 dark:text-error-500 dark:hover:bg-error-500/10"
                >
                  <app-icon name="refresh-cw" [size]="16" />
                  {{ t('settings.reset') }}
                </button>
              </div>

              <div class="surface-card rounded-2xl border p-5">
                <h3 class="text-sm font-semibold text-heading">{{ t('settings.rolesTitle') }}</h3>
                <ul class="mt-4 space-y-2">
                  @for (role of qms.roles(); track role.id) {
                    <li class="flex items-center justify-between gap-3 rounded-lg border border-themed px-3 py-2">
                      <span class="text-sm text-body">{{ role.name }}</span>
                      <span class="text-xs text-muted">{{ t(pl('trainings.headcount', headcount(role.id)), { count: headcount(role.id) }) }}</span>
                    </li>
                  }
                </ul>
                <p class="mt-3 text-xs text-muted">{{ t('settings.rolesHint', { role: firstRoleName() }) }}</p>
              </div>
            </div>
          }
        }
      </app-tabs>
    </ng-container>
  `,
})
export class SettingsPageComponent {
  auth = inject(AuthService);
  ui = inject(UiService);
  qms = inject(QmsService);
  private transloco = inject(TranslocoService);
  protected lang = signal(this.transloco.getActiveLang());

  protected readonly control = CONTROL;
  protected readonly languages = LANGUAGES;
  protected readonly iconChoices = ICON_CHOICES;

  protected readonly tab = signal(0);

  protected profileName = signal(this.auth.user()?.name ?? '');
  protected profileEmail = signal(this.auth.user()?.email ?? '');
  protected profileRole = signal(this.auth.user()?.role ?? '');

  private readonly orgPatch = signal<Partial<Organization>>({});
  protected readonly org = computed<Organization>(() => ({ ...this.qms.organization(), ...this.orgPatch() }));

  protected newProcessName = signal('');
  protected newProcessOwnerId = signal(this.qms.people()[0]?.id ?? 1);
  protected newProcessIcon = signal('factory');
  protected pl = usePlural();

  constructor() {
    usePageTitle('settings.pageTitle');
    this.transloco.langChanges$.subscribe((l) => this.lang.set(l));
  }

  protected readonly initials = computed(() => {
    const name = this.auth.user()?.name ?? '?';
    return name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');
  });

  protected tabs(t: (key: string) => string): TabItem[] {
    return [
      { label: t('settings.tabs.profile'), icon: 'user' },
      { label: t('settings.tabs.organization'), icon: 'building' },
      { label: t('settings.tabs.processes'), icon: 'factory' },
      { label: t('settings.tabs.standards'), icon: 'book' },
      { label: t('settings.tabs.appearance'), icon: 'sliders' },
    ];
  }

  protected patchOrg(patch: Partial<Organization>) {
    this.orgPatch.update((p) => ({ ...p, ...patch }));
  }

  protected saveProfile() {
    this.auth.updateProfile({ name: this.profileName(), email: this.profileEmail(), role: this.profileRole() });
    this.ui.notifySuccess(this.transloco.translate('settings.savedProfile'));
  }

  protected saveOrg() {
    this.qms.updateOrganization(this.org());
    this.orgPatch.set({});
    this.ui.notifySuccess(this.transloco.translate('settings.savedOrg'));
  }

  protected ownerOf(process: Process) {
    return personById(this.qms.people(), process.ownerId);
  }

  protected addProcess() {
    if (this.newProcessName().trim().length < 3) return;
    this.qms.addProcess({
      name: this.newProcessName().trim(),
      ownerId: this.newProcessOwnerId(),
      color: '#465fff',
      icon: this.newProcessIcon(),
      description: '',
    });
    this.ui.notifySuccess(this.transloco.translate('settings.processAdded'));
    this.newProcessName.set('');
    this.newProcessOwnerId.set(this.qms.people()[0]?.id ?? 1);
    this.newProcessIcon.set('factory');
  }

  protected removeProcess(process: Process) {
    this.qms.removeProcess(process.id);
    this.ui.notifyWarning(this.transloco.translate('settings.processRemoved'));
  }

  protected headcount(roleId: number) {
    return this.qms.people().filter((p) => p.roleId === roleId).length;
  }

  protected firstRoleName() {
    return roleById(this.qms.roles(), 1)?.name ?? '';
  }

  protected setLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  protected onReset() {
    this.qms.reset();
    this.ui.notifyWarning(this.transloco.translate('settings.resetDone'));
  }
}
