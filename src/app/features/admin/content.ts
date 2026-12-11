import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Session } from '../../core/auth/session';
import { LIBRARY_CATEGORIES, LIBRARY_CATEGORY_LABEL, SHOW_NEWS_AND_EVENTS } from '../../core/catalog';
import { toFileRef } from '../../core/data/mock/mock-repositories';
import { ContentRepository, DataError } from '../../core/data/repositories';
import { I18N_PIPES, I18n } from '../../core/i18n/i18n';
import { Currency, EventItem, FileRef, LibraryCategory, LibraryDocument, NewsItem } from '../../core/models';
import { Icon } from '../../shared/icon';
import { load } from '../../shared/load';
import { Overlay } from '../../shared/overlay';
import { Field, FileInput, Loading, PageHeader } from '../../shared/ui';

/** Managed content: news and events of the dashboard, the document library and the exchange rates. */
@Component({
  selector: 'app-admin-content',
  imports: [ReactiveFormsModule, Icon, Field, FileInput, Loading, PageHeader, ...I18N_PIPES],
  templateUrl: './content.html',
  styles: `
    .list {
      max-width: 860px;
      margin: 0 0 14px;
      padding: 4px 18px;
      list-style: none;
    }
    .list li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 12px;
      padding: 12px 0;
    }
    .list li + li {
      border-top: 1px solid var(--line);
    }
    .list li > span:not(.icon-tile) {
      flex: 1 1 240px;
      font-weight: 600;
    }
    .list .icon-tile {
      width: 38px;
      height: 38px;
      border-radius: 10px;
    }
    .list small {
      display: block;
      font-weight: 400;
      color: var(--muted);
    }
    form {
      max-width: 860px;
      margin: 8px 0 24px;
    }
    .rate {
      max-width: 140px;
    }
    .rates-note {
      max-width: 760px;
      margin-bottom: 8px;
    }
    .notice {
      margin-top: 16px;
    }
  `,
})
export class AdminContent {
  private readonly repo = inject(ContentRepository);
  private readonly i18n = inject(I18n);
  private readonly overlay = inject(Overlay);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly showNewsAndEvents = SHOW_NEWS_AND_EVENTS;
  protected readonly news = load(() => this.repo.news());
  protected readonly events = load(() => this.repo.events());
  /** Which form is open, if any. */
  protected readonly editing = signal<'news' | 'event' | 'library' | null>(null);
  protected readonly session = inject(Session);
  protected readonly library = load(() => this.repo.library());
  protected readonly rates = load(() => this.repo.rates());
  protected readonly categories = LIBRARY_CATEGORIES;
  protected readonly categoryLabel = LIBRARY_CATEGORY_LABEL;
  protected readonly libraryFile = signal<FileRef | null>(null);
  protected readonly libraryError = signal('');

  protected readonly libraryForm = this.fb.group({
    id: [''],
    category: ['law' as LibraryCategory, Validators.required],
    year: [new Date().getFullYear(), [Validators.required, Validators.min(1975)]],
    titlePt: ['', Validators.required],
    titleEn: ['', Validators.required],
    descriptionPt: ['', Validators.required],
    descriptionEn: ['', Validators.required],
    url: [''],
  });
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
    if (!(await this.confirmDelete(item.title.pt))) return;
    await this.repo.deleteNews(item.id);
    this.overlay.toast('Eliminado.');
    await this.news.reload();
  }

  protected async removeEvent(item: EventItem): Promise<void> {
    if (!(await this.confirmDelete(item.title.pt))) return;
    await this.repo.deleteEvent(item.id);
    this.overlay.toast('Eliminado.');
    await this.events.reload();
  }

  protected editLibrary(item?: LibraryDocument): void {
    this.libraryForm.reset({
      id: item?.id ?? '',
      category: item?.category ?? 'law',
      year: item?.year ?? new Date().getFullYear(),
      titlePt: item?.title.pt ?? '',
      titleEn: item?.title.en ?? '',
      descriptionPt: item?.description.pt ?? '',
      descriptionEn: item?.description.en ?? '',
      url: item?.url ?? '',
    });
    this.libraryFile.set(item?.file ?? null);
    this.libraryError.set('');
    this.editing.set('library');
  }

  protected pickLibraryFile(file: File): void {
    // As with project documents, the demo keeps only the file's metadata.
    this.libraryFile.set(toFileRef(file));
  }

  protected async saveLibrary(): Promise<void> {
    this.libraryForm.markAllAsTouched();
    if (this.libraryForm.invalid) return;
    const v = this.libraryForm.getRawValue();
    if (!this.libraryFile() && !v.url.trim()) {
      this.libraryError.set('Carregue o ficheiro ou indique a ligação para a fonte oficial.');
      return;
    }
    await this.run(async () => {
      await this.repo.saveLibraryDocument({
        id: v.id || undefined,
        category: v.category,
        year: v.year,
        title: { pt: v.titlePt, en: v.titleEn },
        description: { pt: v.descriptionPt, en: v.descriptionEn },
        file: this.libraryFile(),
        url: v.url.trim(),
      });
      await this.library.reload();
    });
  }

  protected async removeLibrary(item: LibraryDocument): Promise<void> {
    if (!(await this.confirmDelete(item.title.pt))) return;
    await this.repo.deleteLibraryDocument(item.id);
    this.overlay.toast('Eliminado.');
    await this.library.reload();
  }

  protected async saveRate(currency: Currency, value: string): Promise<void> {
    this.busy.set(true);
    try {
      await this.repo.saveRate(currency, Number(value));
      await this.rates.reload();
      this.overlay.toast('Câmbio actualizado.');
    } catch (error) {
      if (!(error instanceof DataError)) throw error;
      this.overlay.toast(error.message, 'error');
    } finally {
      this.busy.set(false);
    }
  }

  private confirmDelete(title: string): Promise<boolean> {
    return this.overlay.confirm({
      title: this.i18n.t('Eliminar “{title}”?', { title }),
      message: 'Esta acção não pode ser desfeita.',
      confirmLabel: 'Eliminar',
      danger: true,
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      this.editing.set(null);
      this.overlay.toast('Guardado.');
    } finally {
      this.busy.set(false);
    }
  }
}
