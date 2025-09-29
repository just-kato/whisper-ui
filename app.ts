// Supabase types
declare const supabase: any;

interface TranscriptionResult {
    text: string;
    language: string;
    segments?: Array<{
        start: number;
        end: number;
        text: string;
    }>;
}

interface ErrorResponse {
    error: string;
}

interface SavedTranscription {
    id: string;
    name: string;
    original_text: string;
    formatted_text: string;
    language: string;
    model_used: string;
    file_name: string;
    tags?: string[];
    user_id?: string;
    created_at: string;
    updated_at: string;
}

class SupabaseClient {
    private client: any;
    private supabaseUrl: string = 'https://butkozanfslfwfwehsrw.supabase.co';
    private supabaseKey: string = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ1dGtvemFuZnNsZndmd2Voc3J3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTkxNjYwNjMsImV4cCI6MjA3NDc0MjA2M30.jt6diq5SOkWBRwMm3fnRWmpfQgnoHGOUJUCtr8wd9Jk';

    constructor() {
        // @ts-ignore
        this.client = window.supabase.createClient(this.supabaseUrl, this.supabaseKey);
    }

    // Auth methods
    async signUp(email: string, password: string) {
        const { data, error } = await this.client.auth.signUp({
            email,
            password
        });
        if (error) throw error;
        return data;
    }

    async signIn(email: string, password: string) {
        const { data, error } = await this.client.auth.signInWithPassword({
            email,
            password
        });
        if (error) throw error;
        return data;
    }

    async signOut() {
        const { error } = await this.client.auth.signOut();
        if (error) throw error;
    }

    async getCurrentUser() {
        const { data: { user }, error } = await this.client.auth.getUser();
        if (error) throw error;
        return user;
    }

    onAuthStateChange(callback: (user: any) => void) {
        return this.client.auth.onAuthStateChanged((event: string, session: any) => {
            callback(session?.user || null);
        });
    }

    async saveTranscription(data: Omit<SavedTranscription, 'id' | 'created_at' | 'updated_at'>): Promise<SavedTranscription> {
        // Get current user and add user_id
        const user = await this.getCurrentUser();
        const dataWithUser = {
            ...data,
            user_id: user?.id || null
        };

        const { data: result, error } = await this.client
            .from('transcriptions')
            .insert([dataWithUser])
            .select()
            .single();

        if (error) throw new Error(error.message);
        return result;
    }

    async getTranscriptions(): Promise<SavedTranscription[]> {
        const { data, error } = await this.client
            .from('transcriptions')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw new Error(error.message);
        return data || [];
    }

    async deleteTranscription(id: string): Promise<void> {
        const { error } = await this.client
            .from('transcriptions')
            .delete()
            .eq('id', id);

        if (error) throw new Error(error.message);
    }
}

class TextFormatter {
    static format(text: string): string {
        // Remove extra whitespace and normalize
        let formatted = text.trim();

        // Add proper spacing after punctuation
        formatted = formatted.replace(/([.!?])\s*/g, '$1 ');

        // Capitalize first letter of sentences
        formatted = formatted.replace(/(^|\.\s+)([a-z])/g, (match, p1, p2) => p1 + p2.toUpperCase());

        // Remove multiple spaces
        formatted = formatted.replace(/\s+/g, ' ');

        // Add paragraph breaks for better readability (every ~3-4 sentences)
        const sentences = formatted.match(/[^.!?]+[.!?]+/g) || [formatted];
        let paragraphs: string[] = [];
        let currentParagraph: string[] = [];

        sentences.forEach((sentence, index) => {
            currentParagraph.push(sentence.trim());
            if ((index + 1) % 3 === 0 || index === sentences.length - 1) {
                paragraphs.push(currentParagraph.join(' '));
                currentParagraph = [];
            }
        });

        return paragraphs.join('\n\n');
    }
}

class WhisperUI {
    // Auth elements (optional for now)
    private authModal?: HTMLElement;
    private appContainer?: HTMLElement;
    private loginForm?: HTMLFormElement;
    private signupForm?: HTMLFormElement;
    private loginTab?: HTMLButtonElement;
    private signupTab?: HTMLButtonElement;
    private authError?: HTMLElement;
    private userEmail?: HTMLElement;
    private logoutBtn?: HTMLButtonElement;
    private currentUser: any = null;

    private dropzone: HTMLElement;
    private fileInput: HTMLInputElement;
    private fileInfo: HTMLElement;
    private fileName: HTMLElement;
    private transcribeBtn: HTMLButtonElement;
    private btnText: HTMLElement;
    private progress: HTMLElement;
    private progressBar: HTMLElement;
    private progressText: HTMLElement;
    private results: HTMLElement;
    private transcriptionText: HTMLElement;
    private transcriptionName: HTMLInputElement;
    private transcriptionTags: HTMLInputElement;
    private detectedLang: HTMLElement;
    private error: HTMLElement;
    private errorText: HTMLElement;
    private copyBtn: HTMLButtonElement;
    private downloadBtn: HTMLButtonElement;
    private saveBtn: HTMLButtonElement;
    private modelSize: HTMLSelectElement;
    private language: HTMLSelectElement;
    private task: HTMLSelectElement;
    private selectedFile: File | null = null;
    private currentTranscription: TranscriptionResult | null = null;

    // YouTube elements
    private youtubeUrl: HTMLInputElement;
    private loadYoutubeBtn: HTMLButtonElement;
    private youtubeInfo: HTMLElement;
    private youtubeTitle: HTMLElement;
    private currentYoutubeUrl: string | null = null;

    // Views
    private transcriptionView: HTMLElement;
    private dashboardView: HTMLElement;
    private newTranscriptionBtn: HTMLButtonElement;
    private dashboardBtn: HTMLButtonElement;

    // Dashboard
    private transcriptionsList: HTMLElement;
    private dashboardLoading: HTMLElement;
    private dashboardContent: HTMLElement;
    private emptyState: HTMLElement;
    private refreshDashboard: HTMLButtonElement;

    // Modal
    private detailModal: HTMLElement;
    private closeModal: HTMLButtonElement;
    private detailName: HTMLElement;
    private detailText: HTMLElement;
    private detailLanguage: HTMLElement;
    private detailModel: HTMLElement;
    private detailCreated: HTMLElement;
    private deleteTranscription: HTMLButtonElement;
    private copyDetailText: HTMLButtonElement;
    private currentDetailId: string | null = null;

    private supabase: SupabaseClient;

    constructor() {
        this.supabase = new SupabaseClient();

        // Main elements
        this.dropzone = document.getElementById('dropzone')!;
        this.fileInput = document.getElementById('audioFile') as HTMLInputElement;
        this.fileInfo = document.getElementById('fileInfo')!;
        this.fileName = document.getElementById('fileName')!;
        this.transcribeBtn = document.getElementById('transcribeBtn') as HTMLButtonElement;
        this.btnText = document.getElementById('btnText')!;
        this.progress = document.getElementById('progress')!;
        this.progressBar = document.getElementById('progressBar')!;
        this.progressText = document.getElementById('progressText')!;
        this.results = document.getElementById('results')!;
        this.transcriptionText = document.getElementById('transcriptionText')!;
        this.transcriptionName = document.getElementById('transcriptionName') as HTMLInputElement;
        this.transcriptionTags = document.getElementById('transcriptionTags') as HTMLInputElement;
        this.detectedLang = document.getElementById('detectedLang')!;
        this.error = document.getElementById('error')!;
        this.errorText = document.getElementById('errorText')!;
        this.copyBtn = document.getElementById('copyBtn') as HTMLButtonElement;
        this.downloadBtn = document.getElementById('downloadBtn') as HTMLButtonElement;
        this.saveBtn = document.getElementById('saveBtn') as HTMLButtonElement;
        this.modelSize = document.getElementById('modelSize') as HTMLSelectElement;
        this.language = document.getElementById('language') as HTMLSelectElement;
        this.task = document.getElementById('task') as HTMLSelectElement;

        // Views
        this.transcriptionView = document.getElementById('transcriptionView')!;
        this.dashboardView = document.getElementById('dashboardView')!;
        this.newTranscriptionBtn = document.getElementById('newTranscriptionBtn') as HTMLButtonElement;
        this.dashboardBtn = document.getElementById('dashboardBtn') as HTMLButtonElement;

        // Dashboard
        this.transcriptionsList = document.getElementById('transcriptionsList')!;
        this.dashboardLoading = document.getElementById('dashboardLoading')!;
        this.dashboardContent = document.getElementById('dashboardContent')!;
        this.emptyState = document.getElementById('emptyState')!;
        this.refreshDashboard = document.getElementById('refreshDashboard') as HTMLButtonElement;

        // Modal
        this.detailModal = document.getElementById('detailModal')!;
        this.closeModal = document.getElementById('closeModal') as HTMLButtonElement;
        this.detailName = document.getElementById('detailName')!;
        this.detailText = document.getElementById('detailText')!;
        this.detailLanguage = document.getElementById('detailLanguage')!;
        this.detailModel = document.getElementById('detailModel')!;
        this.detailCreated = document.getElementById('detailCreated')!;
        this.deleteTranscription = document.getElementById('deleteTranscription') as HTMLButtonElement;
        this.copyDetailText = document.getElementById('copyDetailText') as HTMLButtonElement;

        // YouTube elements
        this.youtubeUrl = document.getElementById('youtubeUrl') as HTMLInputElement;
        this.loadYoutubeBtn = document.getElementById('loadYoutubeBtn') as HTMLButtonElement;
        this.youtubeInfo = document.getElementById('youtubeInfo')!;
        this.youtubeTitle = document.getElementById('youtubeTitle')!;

        // Auth elements
        this.authModal = document.getElementById('authModal') as HTMLElement;
        this.appContainer = document.getElementById('appContainer') as HTMLElement;
        this.loginForm = document.getElementById('loginForm') as HTMLFormElement;
        this.signupForm = document.getElementById('signupForm') as HTMLFormElement;
        this.loginTab = document.getElementById('loginTab') as HTMLButtonElement;
        this.signupTab = document.getElementById('signupTab') as HTMLButtonElement;
        this.authError = document.getElementById('authError') as HTMLElement;
        this.userEmail = document.getElementById('userEmail') as HTMLElement;
        this.logoutBtn = document.getElementById('logoutBtn') as HTMLButtonElement;

        this.initializeAuth();
        this.initializeEventListeners();
    }

    private async initializeAuth(): Promise<void> {
        // Check if user is already logged in
        try {
            const user = await this.supabase.getCurrentUser();
            if (user) {
                this.currentUser = user;
                this.showApp();
            } else {
                this.showAuthModal();
            }
        } catch (err) {
            console.log('No user logged in');
            this.showAuthModal();
        }

        // Listen for auth state changes
        this.supabase.onAuthStateChange((user: any) => {
            this.currentUser = user;
            if (user) {
                this.showApp();
            } else {
                this.showAuthModal();
            }
        });
    }

    private showAuthModal(): void {
        this.authModal!.classList.remove('hidden');
        this.appContainer!.classList.add('hidden');
    }

    private showApp(): void {
        this.authModal!.classList.add('hidden');
        this.appContainer!.classList.remove('hidden');
        if (this.currentUser?.email) {
            this.userEmail!.textContent = this.currentUser.email;
        }
    }

    private initializeEventListeners(): void {
        // Auth tabs
        this.loginTab!.addEventListener('click', () => this.switchToLogin());
        this.signupTab!.addEventListener('click', () => this.switchToSignup());

        // Auth forms
        this.loginForm!.addEventListener('submit', (e) => this.handleLogin(e));
        this.signupForm!.addEventListener('submit', (e) => this.handleSignup(e));

        // Logout
        this.logoutBtn!.addEventListener('click', () => this.handleLogout());

        // Navigation
        this.newTranscriptionBtn.addEventListener('click', () => this.showTranscriptionView());
        this.dashboardBtn.addEventListener('click', () => this.showDashboardView());

        // Dropzone click
        this.dropzone.addEventListener('click', () => {
            this.fileInput.click();
        });

        // File input change
        this.fileInput.addEventListener('change', (e) => {
            const target = e.target as HTMLInputElement;
            if (target.files && target.files[0]) {
                this.handleFile(target.files[0]);
            }
        });

        // Drag and drop
        this.dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.dropzone.classList.add('border-blue-500');
        });

        this.dropzone.addEventListener('dragleave', () => {
            this.dropzone.classList.remove('border-blue-500');
        });

        this.dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            this.dropzone.classList.remove('border-blue-500');
            if (e.dataTransfer?.files && e.dataTransfer.files[0]) {
                this.handleFile(e.dataTransfer.files[0]);
            }
        });

        // Transcribe button
        this.transcribeBtn.addEventListener('click', () => {
            console.log('Transcribe button clicked!');
            console.log('Has file:', !!this.selectedFile);
            console.log('Has YouTube URL:', !!this.currentYoutubeUrl);
            if (this.selectedFile || this.currentYoutubeUrl) {
                this.transcribe();
            } else {
                console.log('No file or URL to transcribe');
            }
        });

        // Copy button
        this.copyBtn.addEventListener('click', () => {
            this.copyToClipboard(this.transcriptionText.textContent || '');
        });

        // Download button
        this.downloadBtn.addEventListener('click', () => {
            this.downloadTranscription();
        });

        // Save button
        this.saveBtn.addEventListener('click', () => {
            this.saveTranscription();
        });

        // YouTube button
        this.loadYoutubeBtn.addEventListener('click', () => {
            console.log('Load YouTube button clicked!');
            this.loadYoutubeVideo();
        });

        // Dashboard
        this.refreshDashboard.addEventListener('click', () => {
            this.loadDashboard();
        });

        // Modal
        this.closeModal.addEventListener('click', () => {
            this.detailModal.classList.add('hidden');
        });

        this.copyDetailText.addEventListener('click', () => {
            this.copyToClipboard(this.detailText.textContent || '');
        });

        this.deleteTranscription.addEventListener('click', async () => {
            if (this.currentDetailId && confirm('Are you sure you want to delete this transcription?')) {
                try {
                    await this.supabase.deleteTranscription(this.currentDetailId);
                    this.detailModal.classList.add('hidden');
                    this.loadDashboard();
                } catch (err) {
                    alert('Failed to delete transcription: ' + (err instanceof Error ? err.message : 'Unknown error'));
                }
            }
        });

        // Close modal on background click
        this.detailModal.addEventListener('click', (e) => {
            if (e.target === this.detailModal) {
                this.detailModal.classList.add('hidden');
            }
        });
    }

    private showTranscriptionView(): void {
        this.transcriptionView.classList.remove('hidden');
        this.dashboardView.classList.add('hidden');
        this.newTranscriptionBtn.classList.add('bg-blue-600');
        this.newTranscriptionBtn.classList.remove('bg-gray-700');
        this.dashboardBtn.classList.remove('bg-blue-600');
        this.dashboardBtn.classList.add('bg-gray-700');
    }

    private showDashboardView(): void {
        this.transcriptionView.classList.add('hidden');
        this.dashboardView.classList.remove('hidden');
        this.dashboardBtn.classList.add('bg-blue-600');
        this.dashboardBtn.classList.remove('bg-gray-700');
        this.newTranscriptionBtn.classList.remove('bg-blue-600');
        this.newTranscriptionBtn.classList.add('bg-gray-700');
        this.loadDashboard();
    }

    private loadYoutubeVideo(): void {
        const url = this.youtubeUrl.value.trim();
        if (!url) {
            alert('Please enter a YouTube URL');
            return;
        }

        // Basic YouTube URL validation
        if (!url.includes('youtube.com') && !url.includes('youtu.be')) {
            alert('Please enter a valid YouTube URL');
            return;
        }

        this.currentYoutubeUrl = url;
        this.youtubeTitle.textContent = url;
        this.youtubeInfo.classList.remove('hidden');
        this.fileInfo.classList.add('hidden');
        this.selectedFile = null;
        this.transcribeBtn.disabled = false;
        this.btnText.textContent = 'Transcribe YouTube Video';
        this.results.classList.add('hidden');
        this.error.classList.add('hidden');
    }

    private handleFile(file: File): void {
        this.selectedFile = file;
        this.currentYoutubeUrl = null;
        this.fileName.textContent = file.name;
        this.fileInfo.classList.remove('hidden');
        this.youtubeInfo.classList.add('hidden');
        this.transcribeBtn.disabled = false;
        this.btnText.textContent = 'Transcribe';
        this.results.classList.add('hidden');
        this.error.classList.add('hidden');
    }

    private async transcribe(): Promise<void> {
        console.log('Transcribe called');
        console.log('Selected file:', this.selectedFile);
        console.log('YouTube URL:', this.currentYoutubeUrl);

        if (!this.selectedFile && !this.currentYoutubeUrl) {
            console.log('No file or URL, returning');
            return;
        }

        this.transcribeBtn.disabled = true;
        this.btnText.textContent = this.currentYoutubeUrl ? 'Downloading & Processing...' : 'Processing...';
        this.progress.classList.remove('hidden');
        this.results.classList.add('hidden');
        this.error.classList.add('hidden');

        // Simulate progress
        this.animateProgress();

        const formData = new FormData();

        if (this.currentYoutubeUrl) {
            console.log('Appending YouTube URL to form data:', this.currentYoutubeUrl);
            formData.append('youtube_url', this.currentYoutubeUrl);
        } else if (this.selectedFile) {
            console.log('Appending file to form data:', this.selectedFile.name);
            formData.append('audio', this.selectedFile);
        }

        formData.append('model', this.modelSize.value);
        formData.append('language', this.language.value);
        formData.append('task', this.task.value);

        console.log('Sending request to /transcribe');

        try {
            const response = await fetch('/transcribe', {
                method: 'POST',
                body: formData
            });

            console.log('Response status:', response.status);

            if (!response.ok) {
                const errorData: ErrorResponse = await response.json();
                throw new Error(errorData.error || 'Transcription failed');
            }

            const result: TranscriptionResult = await response.json();
            this.currentTranscription = result;
            this.displayResults(result);
        } catch (err) {
            this.displayError(err instanceof Error ? err.message : 'An unknown error occurred');
        } finally {
            this.progress.classList.add('hidden');
            this.progressBar.style.width = '0%';
            this.transcribeBtn.disabled = false;
            this.btnText.textContent = 'Transcribe';
        }
    }

    private animateProgress(): void {
        let progress = 0;
        const interval = setInterval(() => {
            if (progress >= 90) {
                clearInterval(interval);
                return;
            }
            progress += Math.random() * 10;
            progress = Math.min(progress, 90);
            this.progressBar.style.width = `${progress}%`;
            this.progressText.textContent = `${Math.round(progress)}%`;
        }, 500);

        // Store interval ID to clear it when transcription completes
        (this.progress as any)._interval = interval;
    }

    private displayResults(result: TranscriptionResult): void {
        // Clear progress interval
        if ((this.progress as any)._interval) {
            clearInterval((this.progress as any)._interval);
        }

        this.progressBar.style.width = '100%';
        this.progressText.textContent = '100%';

        // Format the text
        const formattedText = TextFormatter.format(result.text);

        this.transcriptionText.textContent = formattedText;
        this.detectedLang.textContent = result.language.toUpperCase();

        // Auto-generate name from filename or YouTube URL
        if (this.selectedFile) {
            const baseName = this.selectedFile.name.replace(/\.[^/.]+$/, '');
            this.transcriptionName.value = baseName;
        } else if (this.currentYoutubeUrl) {
            this.transcriptionName.value = 'YouTube Video';
        }

        this.results.classList.remove('hidden');
    }

    private displayError(message: string): void {
        this.errorText.textContent = message;
        this.error.classList.remove('hidden');
    }

    private async copyToClipboard(text: string): Promise<void> {
        try {
            await navigator.clipboard.writeText(text);
            // Show temporary success feedback
            const btn = event?.target as HTMLButtonElement;
            if (btn) {
                const originalText = btn.textContent;
                btn.textContent = 'Copied!';
                setTimeout(() => {
                    btn.textContent = originalText;
                }, 2000);
            }
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    }

    private downloadTranscription(): void {
        if (!this.transcriptionText.textContent) return;

        const text = this.transcriptionText.textContent;
        const name = this.transcriptionName.value.trim() || 'transcription';
        const filename = `${name}.txt`;

        // Create blob and download
        const blob = new Blob([text], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    private async saveTranscription(): Promise<void> {
        if (!this.currentTranscription) return;

        const name = this.transcriptionName.value.trim();
        if (!name) {
            alert('Please enter a name for this transcription');
            return;
        }

        // Parse tags from comma-separated input
        const tagsInput = this.transcriptionTags.value.trim();
        const tags = tagsInput
            ? tagsInput.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
            : [];

        this.saveBtn.disabled = true;
        this.saveBtn.textContent = 'Saving...';

        try {
            await this.supabase.saveTranscription({
                name: name,
                original_text: this.currentTranscription.text,
                formatted_text: this.transcriptionText.textContent || '',
                language: this.currentTranscription.language,
                model_used: this.modelSize.value,
                file_name: this.selectedFile?.name || this.currentYoutubeUrl || 'unknown',
                tags: tags
            });

            this.saveBtn.textContent = 'Saved!';
            setTimeout(() => {
                this.saveBtn.textContent = 'Save to Dashboard';
                this.saveBtn.disabled = false;
            }, 2000);
        } catch (err) {
            this.saveBtn.disabled = false;
            this.saveBtn.textContent = 'Save to Dashboard';
            alert('Failed to save: ' + (err instanceof Error ? err.message : 'Unknown error'));
        }
    }

    private async loadDashboard(): Promise<void> {
        this.dashboardLoading.classList.remove('hidden');
        this.dashboardContent.classList.add('hidden');

        try {
            const transcriptions = await this.supabase.getTranscriptions();

            this.dashboardLoading.classList.add('hidden');
            this.dashboardContent.classList.remove('hidden');

            if (transcriptions.length === 0) {
                this.emptyState.classList.remove('hidden');
                this.transcriptionsList.innerHTML = '';
            } else {
                this.emptyState.classList.add('hidden');
                this.renderTranscriptions(transcriptions);
            }
        } catch (err) {
            this.dashboardLoading.classList.add('hidden');
            alert('Failed to load transcriptions: ' + (err instanceof Error ? err.message : 'Unknown error'));
        }
    }

    private renderTranscriptions(transcriptions: SavedTranscription[]): void {
        this.transcriptionsList.innerHTML = transcriptions.map(t => {
            const date = new Date(t.created_at).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });

            const preview = t.formatted_text.substring(0, 100) + (t.formatted_text.length > 100 ? '...' : '');

            // Render tags as pill badges
            const tagsHtml = t.tags && t.tags.length > 0
                ? `<div class="flex flex-wrap gap-2 mt-3">
                    ${t.tags.map(tag => `
                        <span class="bg-blue-600 text-white text-xs px-3 py-1 rounded-full">${this.escapeHtml(tag)}</span>
                    `).join('')}
                   </div>`
                : '';

            return `
                <div class="bg-gray-700 rounded-lg p-6 hover:bg-gray-600 transition-all cursor-pointer shadow-lg hover:shadow-xl" data-id="${t.id}">
                    <div class="flex justify-between items-start mb-3">
                        <h3 class="text-lg font-bold line-clamp-1">${this.escapeHtml(t.name)}</h3>
                        <span class="text-xs text-gray-400 whitespace-nowrap ml-2">${date}</span>
                    </div>
                    <p class="text-gray-300 text-sm mb-3 line-clamp-3">${this.escapeHtml(preview)}</p>
                    <div class="flex flex-wrap gap-2 text-xs text-gray-400 mb-2">
                        <span>🌍 ${t.language.toUpperCase()}</span>
                        <span>•</span>
                        <span>🤖 ${t.model_used}</span>
                    </div>
                    ${tagsHtml}
                </div>
            `;
        }).join('');

        // Add click listeners
        this.transcriptionsList.querySelectorAll('[data-id]').forEach(element => {
            element.addEventListener('click', () => {
                const id = element.getAttribute('data-id');
                const transcription = transcriptions.find(t => t.id === id);
                if (transcription) {
                    this.showDetailModal(transcription);
                }
            });
        });
    }

    private showDetailModal(transcription: SavedTranscription): void {
        this.currentDetailId = transcription.id;
        this.detailName.textContent = transcription.name;
        this.detailText.textContent = transcription.formatted_text;
        this.detailLanguage.textContent = transcription.language.toUpperCase();
        this.detailModel.textContent = transcription.model_used;
        this.detailCreated.textContent = new Date(transcription.created_at).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
        this.detailModal.classList.remove('hidden');
    }

    private escapeHtml(text: string): string {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Auth methods
    private switchToLogin(): void {
        this.loginForm!.classList.remove('hidden');
        this.signupForm!.classList.add('hidden');
        this.loginTab!.classList.add('bg-blue-600');
        this.loginTab!.classList.remove('bg-gray-700');
        this.signupTab!.classList.remove('bg-blue-600');
        this.signupTab!.classList.add('bg-gray-700');
        this.authError!.classList.add('hidden');
    }

    private switchToSignup(): void {
        this.signupForm!.classList.remove('hidden');
        this.loginForm!.classList.add('hidden');
        this.signupTab!.classList.add('bg-blue-600');
        this.signupTab!.classList.remove('bg-gray-700');
        this.loginTab!.classList.remove('bg-blue-600');
        this.loginTab!.classList.add('bg-gray-700');
        this.authError!.classList.add('hidden');
    }

    private async handleLogin(e: Event): Promise<void> {
        e.preventDefault();
        this.authError!.classList.add('hidden');

        const email = (document.getElementById('loginEmail') as HTMLInputElement).value;
        const password = (document.getElementById('loginPassword') as HTMLInputElement).value;

        try {
            await this.supabase.signIn(email, password);
            // Auth state change will trigger showApp()
        } catch (err) {
            this.authError!.textContent = err instanceof Error ? err.message : 'Login failed';
            this.authError!.classList.remove('hidden');
        }
    }

    private async handleSignup(e: Event): Promise<void> {
        e.preventDefault();
        this.authError!.classList.add('hidden');

        const email = (document.getElementById('signupEmail') as HTMLInputElement).value;
        const password = (document.getElementById('signupPassword') as HTMLInputElement).value;
        const confirmPassword = (document.getElementById('signupPasswordConfirm') as HTMLInputElement).value;

        if (password !== confirmPassword) {
            this.authError!.textContent = 'Passwords do not match';
            this.authError!.classList.remove('hidden');
            return;
        }

        try {
            await this.supabase.signUp(email, password);
            this.authError!.textContent = 'Account created! Please check your email to confirm.';
            this.authError!.classList.remove('hidden');
            this.authError!.classList.remove('bg-red-900/50', 'border-red-700');
            this.authError!.classList.add('bg-green-900/50', 'border-green-700');
        } catch (err) {
            this.authError!.textContent = err instanceof Error ? err.message : 'Signup failed';
            this.authError!.classList.remove('hidden');
        }
    }

    private async handleLogout(): Promise<void> {
        try {
            await this.supabase.signOut();
            // Auth state change will trigger showAuthModal()
        } catch (err) {
            alert('Logout failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
        }
    }
}

// Initialize the app
console.log('Initializing WhisperUI...');
try {
    const app = new WhisperUI();
    console.log('WhisperUI initialized successfully');
} catch (error) {
    console.error('Failed to initialize WhisperUI:', error);
}