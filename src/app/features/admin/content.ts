import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ContentRepository } from '../../core/data/repositories';
import { I18N_PIPES, I18n } from '../../core/i18n/i18n';
import { EventItem, NewsItem } from '../../core/models';
import { load } from '../../shared/load';
import { Field, Loading, PageHeader } from '../../shared/ui';

/** News and events shown on the investor dashboard, edited in both languages. */
@Component({
  selector: 'app-admin-content',
  imports: [ReactiveFormsModule, Field, Loading, PageHeader, ...I18N_PIPES],
  templateUrl: './content.html',
  styles: `
    .list {
      max-width: 760px;
      margin: 0 0 16px;
      padding: 0;
      list-style: none;
    }
    .list li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 14px;
      padding: 10px 0;
      border-bottom: 1px solid var(--line);
    }
    .list span {
      flex: 1 1 260px;
    }
    .list small {
      display: block;
      color: var(--muted);
    }
    form {
      max-width: 800px;
      margin: 8px 0 24px;
    }
  `,
})
export class AdminContent {
  private readonly repo = inject(ContentRepository);
  private readonly i18n = inject(I18n);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly news = load(() => this.repo.news());
  protected readonly events = load(() => this.repo.events());
  /** Which form is open, if any. */
  protected readonly editing = signal<'news' | 'event' | null>(null);
  protected readonly busy = signal(false);

  protected readonly newsForm = this.fb.group({
    id: [''],
    date: ['', Validators.required],
    titlePt: ['', Validators.required],
    titleEn: ['', Validators.required],
    bodyPt: ['', Validators.required],
    bodyEn: ['', Validators.required],
  });

  protected readonly eventForm = this.fb.group({
    id: [''],
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
    titlePt: ['', Validators.required],
    titleEn: ['', Validators.required],
    locationPt: ['', Validators.required],
    locationEn: ['', Validators.required],
  });

  protected editNews(item?: NewsItem): void {
    this.newsForm.reset({
      id: item?.id ?? '',
      date: item?.date ?? '',
      titlePt: item?.title.pt ?? '',
      titleEn: item?.title.en ?? '',
      bodyPt: item?.body.pt ?? '',
      bodyEn: item?.body.en ?? '',
    });
    this.editing.set('news');
  }

  protected editEvent(item?: EventItem): void {
    this.eventForm.reset({
      id: item?.id ?? '',
      startDate: item?.startDate ?? '',
      endDate: item?.endDate ?? '',
      titlePt: item?.title.pt ?? '',
      titleEn: item?.title.en ?? '',
      locationPt: item?.location.pt ?? '',
      locationEn: item?.location.en ?? '',
    });
    this.editing.set('event');
  }

  protected async saveNews(): Promise<void> {
    this.newsForm.markAllAsTouched();
    if (this.newsForm.invalid) return;
    const v = this.newsForm.getRawValue();
    await this.run(async () => {
      await this.repo.saveNews({
        id: v.id || undefined,
        date: v.date,
        title: { pt: v.titlePt, en: v.titleEn },
        body: { pt: v.bodyPt, en: v.bodyEn },
      });
      await this.news.reload();
    });
  }

  protected async saveEvent(): Promise<void> {
    this.eventForm.markAllAsTouched();
    if (this.eventForm.invalid) return;
    const v = this.eventForm.getRawValue();
    await this.run(async () => {
      await this.repo.saveEvent({
        id: v.id || undefined,
        startDate: v.startDate,
        endDate: v.endDate,
        title: { pt: v.titlePt, en: v.titleEn },
        location: { pt: v.locationPt, en: v.locationEn },
      });
      await this.events.reload();
    });
  }

  protected async removeNews(item: NewsItem): Promise<void> {
    if (!this.confirmDelete(item.title.pt)) return;
    await this.repo.deleteNews(item.id);
    await this.news.reload();
  }

  protected async removeEvent(item: EventItem): Promise<void> {
    if (!this.confirmDelete(item.title.pt)) return;
    await this.repo.deleteEvent(item.id);
    await this.events.reload();
  }

  private confirmDelete(title: string): boolean {
    return confirm(this.i18n.t('Eliminar “{title}”?', { title }));
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.editing.set(null);
    } finally {
      this.busy.set(false);
    }
  }
}
