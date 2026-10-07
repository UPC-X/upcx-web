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
interface PublicProfile {
  id: string;
  name: string;
  rating: number;
  review_count: number;
  reviews: {
    id: string;
    reviewer_name: string;
    rating: number;
    comment: string;
    created_at: string;
  }[];
}
interface PaymentEvidence {
  id: string;
  author_id: string;
  created_at: string;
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
  ownListings = signal<Listing[]>([]);
  profile = signal<PublicProfile | null>(null);
  editingId = signal<string | null>(null);
  withdrawing = signal<Listing | null>(null);
  evidences = signal<PaymentEvidence[]>([]);
  evidenceImages = signal<Record<string, string>>({});
  evidenceLoading = signal(false);
  evidenceFailed = signal(false);
  revisingDeal = signal(false);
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
  private polling = false;
  private profileId = '';
  private evidenceVersion = 0;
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
    this.clearEvidence();
  }
  private async request(path: string, method = 'GET', body?: object | FormData): Promise<Response> {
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
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 && this.me()) {
        this.clearSession();
        throw new ApiError('Tu sesión ha vencido. Inicia sesión nuevamente para continuar.', 401);
      }
      throw new ApiError(
        data.message || `No se pudo completar la solicitud (${response.status}).`,
        response.status,
      );
    }
    return response;
  }
  async api<T>(path: string, method = 'GET', body?: object | FormData): Promise<T> {
    const response = await this.request(path, method, body);
    return response.json();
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
    this.ownListings.set([]);
    this.profile.set(null);
    this.editingId.set(null);
    this.withdrawing.set(null);
    this.revisingDeal.set(false);
    this.clearEvidence();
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
      const [listings, favorites, threads, ownListings] = await Promise.all([
        this.api<Listing[]>(
          `/listings?q=${encodeURIComponent(this.q)}&campus=${encodeURIComponent(this.campus)}&category=${encodeURIComponent(this.category)}`,
        ),
        this.api<Listing[]>('/me/favorites'),
        this.api<Thread[]>('/conversations'),
        this.page() === 'own'
          ? this.api<Listing[]>('/me/listings')
          : Promise.resolve(this.ownListings()),
      ]);
      if (this.me()?.id !== userId) return;
      this.listings.set(listings);
      this.favorites.set(favorites);
      this.threads.set(threads);
      this.ownListings.set(ownListings);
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
    if (page === 'profile') return this.viewProfile(this.me()!.id);
    if (page === 'publish') this.resetDraft();
    this.page.set(page);
    this.selected.set(null);
    this.withdrawing.set(null);
    if (page === 'publish') {
      this.error.set('');
      this.notice.set('');
      return;
    }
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
      const editingId = this.editingId();
      await this.api(
        editingId ? `/listings/${editingId}` : '/listings',
        editingId ? 'PUT' : 'POST',
        this.draft,
      );
      this.resetDraft();
      this.page.set(editingId ? 'own' : 'catalog');
      await this.refresh();
      this.notice.set(
        editingId ? 'Los cambios de tu aviso se guardaron.' : 'Tu aviso ya está publicado.',
      );
    });
  }
  private resetDraft() {
    this.editingId.set(null);
    this.preview.set(false);
    this.draft = {
      title: '',
      description: '',
      price: 1,
      campus: 'Monterrico',
      category: 'Tecnología',
      condition: 'Usado',
      imageId: '',
    };
  }
  editListing(item: Listing) {
    if (item.seller_id !== this.me()?.id || item.status !== 'available') return;
    this.editingId.set(item.id);
    this.draft = {
      title: item.title,
      description: item.description,
      price: item.price,
      campus: item.campus,
      category: item.category,
      condition: item.condition,
      imageId: item.image_id,
    };
    this.preview.set(false);
    this.page.set('publish');
    this.selected.set(null);
    this.notice.set('');
    this.error.set('');
  }
  async withdrawListing() {
    const item = this.withdrawing();
    if (!item) return;
    await this.run(async () => {
      await this.api(`/listings/${item.id}`, 'DELETE');
      this.withdrawing.set(null);
      this.selected.set(null);
      await this.refresh();
      this.notice.set(
        'Aviso retirado del catálogo. Se conserva el historial de tus conversaciones.',
      );
    });
  }
  async viewProfile(id: string) {
    this.profileId = id;
    this.profile.set(null);
    this.selected.set(null);
    this.page.set('profile');
    await this.run(async () => {
      const userId = this.me()?.id;
      const profile = await this.api<PublicProfile>(`/students/${id}`);
      if (userId === this.me()?.id && this.profileId === id) this.profile.set(profile);
    });
  }
  retryProfile() {
    return this.viewProfile(this.profileId);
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
    const userId = this.me()?.id;
    const conversation = await this.api<Conversation>(`/conversations/${id}`);
    if (this.me()?.id !== userId) return;
    this.clearEvidence();
    this.conversation.set(conversation);
    this.revisingDeal.set(false);
    this.agreedPrice = this.conversation()!.price;
    this.message = '';
    this.review = '';
    await this.loadEvidence(id);
  }
  async poll() {
    if (this.polling || !this.me()) return;
    this.polling = true;
    const userId = this.me()!.id;
    try {
      const threads = await this.api<Thread[]>('/conversations');
      if (this.me()?.id !== userId) return;
      this.threads.set(threads);
      const id = this.conversation()?.id;
      if (id) {
        const data = await this.api<Conversation>(`/conversations/${id}`);
        if (this.conversation()?.id === id && this.me()?.id === userId) {
          this.conversation.set(data);
          await this.loadEvidence(id);
        }
      }
    } catch (error) {
      this.error.set(
        error instanceof ApiError
          ? error.message
          : 'No se pudo actualizar la conversación. Usa Actualizar para reintentar.',
      );
    } finally {
      this.polling = false;
    }
  }
  private clearEvidence() {
    this.evidenceVersion++;
    for (const url of Object.values(this.evidenceImages())) URL.revokeObjectURL(url);
    this.evidenceImages.set({});
    this.evidences.set([]);
    this.evidenceFailed.set(false);
    this.evidenceLoading.set(false);
  }
  async loadEvidence(id = this.conversation()?.id) {
    if (!id) return;
    const userId = this.me()?.id;
    const version = ++this.evidenceVersion;
    this.evidenceLoading.set(true);
    this.evidenceFailed.set(false);
    const created: string[] = [];
    try {
      const records = await this.api<PaymentEvidence[]>(`/conversations/${id}/payment-evidences`);
      const images: Record<string, string> = {};
      for (const record of records) {
        if (
          this.me()?.id !== userId ||
          this.conversation()?.id !== id ||
          this.evidenceVersion !== version
        )
          break;
        images[record.id] = this.evidenceImages()[record.id] ?? '';
        if (!images[record.id]) {
          const response = await this.request(`/payment-evidences/${record.id}/image`);
          images[record.id] = URL.createObjectURL(await response.blob());
          created.push(images[record.id]);
        }
      }
      if (
        this.me()?.id !== userId ||
        this.conversation()?.id !== id ||
        this.evidenceVersion !== version
      ) {
        created.forEach((url) => URL.revokeObjectURL(url));
        return;
      }
      for (const [recordId, url] of Object.entries(this.evidenceImages())) {
        if (!images[recordId]) URL.revokeObjectURL(url);
      }
      this.evidenceImages.set(images);
      this.evidences.set(records);
    } catch (error) {
      created.forEach((url) => URL.revokeObjectURL(url));
      if (
        this.me()?.id === userId &&
        this.conversation()?.id === id &&
        this.evidenceVersion === version
      ) {
        this.evidenceFailed.set(true);
        this.error.set(
          error instanceof Error ? error.message : 'No pudimos cargar las evidencias.',
        );
      }
    } finally {
      if (this.conversation()?.id === id && this.evidenceVersion === version)
        this.evidenceLoading.set(false);
    }
  }
  async uploadEvidence(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const id = this.conversation()?.id;
    if (!file || !id) return;
    await this.run(async () => {
      const data = new FormData();
      data.append('file', file);
      await this.api(`/conversations/${id}/payment-evidences`, 'POST', data);
      await this.loadEvidence(id);
      this.notice.set(
        'Evidencia adjuntada. Solo ustedes dos pueden consultarla; UPC-X no verifica pagos.',
      );
    });
    input.value = '';
  }
  startDealRevision() {
    const deal = this.conversation()?.deal;
    if (
      !deal ||
      !['proposed', 'agreed'].includes(deal.status) ||
      deal.buyer_confirmed ||
      deal.seller_confirmed
    )
      return;
    this.agreedPrice = deal.price;
    this.meetingPoint = deal.meeting_point;
    const date = new Date(deal.meeting_at);
    this.meetingAt = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
    this.revisingDeal.set(true);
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
        await this.api<Conversation>(
          `/conversations/${this.conversation()!.id}/deal`,
          this.revisingDeal() ? 'PUT' : 'POST',
          {
            price: this.agreedPrice,
            campus: this.conversation()!.campus,
            meetingPoint: this.meetingPoint,
            meetingAt: new Date(this.meetingAt).toISOString(),
          },
        ),
      );
      this.revisingDeal.set(false);
      await this.refresh();
      this.notice.set(
        'Tu contraparte debe aceptar los datos del encuentro antes de confirmar la entrega.',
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
          withdrawn: 'Retirado',
          proposed: 'Esperando aceptación',
          agreed: 'Encuentro acordado',
          completed: 'Entrega completada',
          cancelled: 'Cancelado',
        } as Record<string, string>
      )[status] ?? status
    );
  }
}
