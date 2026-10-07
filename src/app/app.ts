import { Component, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CurrencyPipe, DatePipe } from '@angular/common';
interface User {
  id: string;
  name: string;
  email: string;
}
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
interface Listing {
  id: string;
  seller_id: string;
  seller_name: string;
  title: string;
  description: string;
  price: number;
  campus: string;
  category: string;
  condition: string;
  image_id: string;
  status: string;
}
interface Thread {
  id: string;
  title: string;
  seller_name: string;
  buyer_name: string;
}
interface Deal {
  price: number;
  campus: string;
  meeting_point: string;
  meeting_at: string;
  status: string;
  buyer_accepted: boolean;
  seller_accepted: boolean;
  buyer_confirmed: boolean;
  seller_confirmed: boolean;
}
interface Conversation extends Thread {
  buyer_id: string;
  seller_id: string;
  campus: string;
  price: number;
  messages: { id: string; sender_id: string; content: string; created_at: string }[];
  deal: Deal | null;
  reviews: { reviewer_id: string; rating: number; comment: string }[];
}
@Component({
  selector: 'app-root',
  imports: [FormsModule, CurrencyPipe, DatePipe],
  templateUrl: './app.html',
})
export class App implements OnInit, OnDestroy {
  me = signal<User | null>(null);
  busy = signal(false);
  loading = signal(false);
  loadFailed = signal(false);
  notice = signal('');
  error = signal('');
  page = signal('catalog');
  authMode = signal('login');
  listings = signal<Listing[]>([]);
  favorites = signal<Listing[]>([]);
  threads = signal<Thread[]>([]);
  conversation = signal<Conversation | null>(null);
  selected = signal<Listing | null>(null);
  preview = signal(false);
  email = '';
  password = '';
  name = '';
  code = '';
  challengeId = '';
  q = '';
  campus = '';
  category = '';
  message = '';
  rating = 5;
  review = '';
  readonly campuses = ['Monterrico', 'San Miguel', 'San Isidro', 'Villa'];
  readonly categories = ['Tecnología', 'Libros', 'Ropa', 'Otros'];
  draft = {
    title: '',
    description: '',
    price: 1,
    campus: 'Monterrico',
    category: 'Tecnología',
    condition: 'Usado',
    imageId: '',
  };
  meetingPoint = '';
  meetingAt = '';
  agreedPrice = 1;
  apiBase = '';
  private timer?: ReturnType<typeof setInterval>;
  async ngOnInit() {
    try {
      const config = await fetch('/config.json');
      if (!config.ok) throw new Error('Configuración no disponible.');
      this.apiBase = (await config.json()).apiBase ?? '';
      try {
        this.me.set(await this.api<User>('/auth/me'));
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      if (this.me()) await this.run(() => this.refresh());
      this.timer = setInterval(() => {
        if (this.me() && this.page() === 'messages' && !this.busy()) void this.poll();
      }, 5000);
    } catch {
      this.error.set('No se pudo conectar. Recarga la página o revisa la conexión.');
    }
  }
  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  async api<T>(path: string, method = 'GET', body?: object | FormData): Promise<T> {
    const multipart = body instanceof FormData;
    let response: Response;
    try {
      response = await fetch(`${this.apiBase}/api${path}`, {
        method,
        credentials: 'include',
        headers: {
          'X-UPCX-Client': 'web',
          ...(!multipart && body ? { 'Content-Type': 'application/json' } : {}),
        },
        body: body ? (multipart ? body : JSON.stringify(body)) : undefined,
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      throw new ApiError(
        'No pudimos conectar con el servicio. Revisa tu conexión y vuelve a intentar.',
        0,
      );
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && this.me()) {
        this.clearSession();
        throw new ApiError('Tu sesión ha vencido. Inicia sesión nuevamente para continuar.', 401);
      }
      throw new ApiError(
        data.message || `No se pudo completar la solicitud (${response.status}).`,
        response.status,
      );
    }
    return data;
  }
  async run(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await action();
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Revisa tu conexión e inténtalo nuevamente.');
    } finally {
      this.busy.set(false);
    }
  }
  async authenticate() {
    await this.run(async () => {
      const mode = this.authMode();
      if (mode === 'login') {
        await this.api('/auth/login', 'POST', { email: this.email, password: this.password });
        this.password = '';
        this.me.set(await this.api<User>('/auth/me'));
        await this.refresh();
      } else if (mode === 'register' || mode === 'forgot' || mode === 'resend') {
        const result = await this.api<{ challengeId: string }>(`/auth/${mode}`, 'POST', {
          email: this.email,
          password: this.password,
          name: this.name,
        });
        this.challengeId = result.challengeId;
        this.code = '';
        this.password = '';
        this.authMode.set(mode === 'forgot' ? 'reset' : 'verify');
        this.notice.set('Revisa tu correo e ingresa el código.');
      } else {
        await this.api(`/auth/${mode}`, 'POST', {
          challengeId: this.challengeId,
          code: this.code,
          password: this.password,
        });
        this.authMode.set('login');
        this.password = '';
        this.notice.set('Acceso actualizado. Ya puedes iniciar sesión.');
      }
    });
  }
  async logout() {
    await this.run(async () => {
      await this.api('/auth/logout', 'POST', {});
      this.clearSession();
    });
  }
  private clearSession() {
    this.me.set(null);
    this.listings.set([]);
    this.favorites.set([]);
    this.threads.set([]);
    this.conversation.set(null);
    this.selected.set(null);
    this.authMode.set('login');
    this.page.set('catalog');
    this.password = '';
    this.code = '';
    this.challengeId = '';
    this.message = '';
    this.review = '';
    this.preview.set(false);
    this.draft = { ...this.draft, title: '', description: '', imageId: '', price: 1 };
    this.notice.set('');
  }
  async refresh() {
    const userId = this.me()?.id;
    this.loading.set(true);
    this.loadFailed.set(false);
    try {
      const [listings, favorites, threads] = await Promise.all([
        this.api<Listing[]>(
          `/listings?q=${encodeURIComponent(this.q)}&campus=${encodeURIComponent(this.campus)}&category=${encodeURIComponent(this.category)}`,
        ),
        this.api<Listing[]>('/me/favorites'),
        this.api<Thread[]>('/conversations'),
      ]);
      if (this.me()?.id !== userId) return;
      this.listings.set(listings);
      this.favorites.set(favorites);
      this.threads.set(threads);
    } catch (error) {
      this.loadFailed.set(true);
      throw error;
    } finally {
      this.loading.set(false);
    }
  }
  isSaved(id: string) {
    return this.favorites().some((item) => item.id === id);
  }
  async toggleFavorite(item: Listing) {
    await this.run(async () => {
      const saved = this.isSaved(item.id);
      await this.api(`/me/favorites/${item.id}`, saved ? 'DELETE' : 'PUT');
      this.favorites.set(await this.api<Listing[]>('/me/favorites'));
      this.notice.set(
        saved ? 'Aviso retirado de guardados.' : 'Aviso guardado. Lo encontrarás en Guardados.',
      );
    });
  }
  async navigate(page: string) {
    this.page.set(page);
    this.selected.set(null);
    await this.run(() => this.refresh());
  }
  image(id: string) {
    return `${this.apiBase}/api/images/${id}`;
  }
  async upload(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    await this.run(async () => {
      const data = new FormData();
      data.append('file', file);
      const image = await this.api<{ id: string }>('/images', 'POST', data);
      this.draft.imageId = image.id;
    });
  }
  async publish() {
    await this.run(async () => {
      await this.api('/listings', 'POST', this.draft);
      this.preview.set(false);
      this.draft = { ...this.draft, title: '', description: '', imageId: '', price: 1 };
      this.page.set('catalog');
      await this.refresh();
      this.notice.set('Tu aviso ya está publicado.');
    });
  }
  async contact(listing: Listing) {
    await this.run(async () => {
      const c = await this.api<{ id: string }>(`/listings/${listing.id}/contact`, 'POST', {});
      await this.openThread(c.id);
      this.page.set('messages');
      this.selected.set(null);
      await this.refresh();
    });
  }
  async openThread(id: string) {
    this.conversation.set(await this.api<Conversation>(`/conversations/${id}`));
    this.agreedPrice = this.conversation()!.price;
    this.message = '';
    this.review = '';
  }
  async poll() {
    try {
      this.threads.set(await this.api<Thread[]>('/conversations'));
      const id = this.conversation()?.id;
      if (id) {
        const data = await this.api<Conversation>(`/conversations/${id}`);
        if (this.conversation()?.id === id) this.conversation.set(data);
      }
    } catch (error) {
      this.error.set(
        error instanceof ApiError
          ? error.message
          : 'No se pudo actualizar la conversación. Usa Actualizar para reintentar.',
      );
    }
  }
  async send() {
    await this.run(async () => {
      this.conversation.set(
        await this.api<Conversation>(`/conversations/${this.conversation()!.id}/messages`, 'POST', {
          content: this.message,
        }),
      );
      this.message = '';
    });
  }
  async propose() {
    await this.run(async () => {
      this.conversation.set(
        await this.api<Conversation>(`/conversations/${this.conversation()!.id}/deal`, 'POST', {
          price: this.agreedPrice,
          campus: this.conversation()!.campus,
          meetingPoint: this.meetingPoint,
          meetingAt: new Date(this.meetingAt).toISOString(),
        }),
      );
    });
  }
  async transition(action: string) {
    if (
      action === 'cancel' &&
      !window.confirm(
        '¿Cancelar este acuerdo? Se liberará la reserva y ambos verán la cancelación.',
      )
    )
      return;
    await this.run(async () => {
      this.conversation.set(
        await this.api<Conversation>(
          `/conversations/${this.conversation()!.id}/deal/${action}`,
          'POST',
          {},
        ),
      );
      await this.refresh();
    });
  }
  async submitReview() {
    await this.run(async () => {
      this.conversation.set(
        await this.api<Conversation>(`/conversations/${this.conversation()!.id}/reviews`, 'POST', {
          rating: +this.rating,
          comment: this.review,
        }),
      );
      this.review = '';
    });
  }
  isBuyer() {
    return this.conversation()?.buyer_id === this.me()?.id;
  }
  accepted() {
    const d = this.conversation()?.deal;
    return this.isBuyer() ? d?.buyer_accepted : d?.seller_accepted;
  }
  confirmed() {
    const d = this.conversation()?.deal;
    return this.isBuyer() ? d?.buyer_confirmed : d?.seller_confirmed;
  }
  reviewed() {
    return this.conversation()?.reviews.some((r) => r.reviewer_id === this.me()?.id);
  }
  label(status: string) {
    return (
      (
        {
          available: 'Disponible',
          reserved: 'Reservado',
          sold: 'Vendido',
          proposed: 'Esperando aceptación',
          agreed: 'Encuentro acordado',
          completed: 'Entrega completada',
          cancelled: 'Cancelado',
        } as Record<string, string>
      )[status] ?? status
    );
  }
}
