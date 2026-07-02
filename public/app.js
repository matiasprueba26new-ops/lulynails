/* ==========================================
   NAILS LULY - LÓGICA DE APLICACIÓN (VANILLA JS)
   ========================================== */

document.addEventListener('DOMContentLoaded', () => {

    // Cachés locales en memoria para mantener el rendimiento y sincronización fluida
    let usersCache = [];
    let appointmentsCache = [];
    let blockedDatesCache = [];
    let blockedSlotsCache = [];

    // ==========================================
    // 1. SISTEMA DE ALMACENAMIENTO (API REST + SQLITE LOCAL)
    // ==========================================
    const db = {
        getUsers: () => usersCache,
        saveUser: async (user) => {
            const res = await fetch('/api/users', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(user)
            });
            if (!res.ok) throw new Error('Error al guardar el usuario');
            await syncData();
        },
        
        getAppointments: () => appointmentsCache,
        saveAppointment: async (appt) => {
            const res = await fetch('/api/appointments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(appt)
            });
            if (!res.ok) throw new Error('Error al guardar la cita');
            await syncData();
        },
        updateAppointmentStatus: async (apptId, status) => {
            const res = await fetch(`/api/appointments/${apptId}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });
            if (!res.ok) throw new Error('Error al actualizar el estado de la cita');
            await syncData();
        },
        updateAppointments: (appts) => {
            // No se usa
        },

        getBlockedDates: () => blockedDatesCache,
        saveBlockedDate: async (date) => {
            const res = await fetch('/api/blocked-dates', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ date })
            });
            if (!res.ok) throw new Error('Error al bloquear fecha');
            await syncData();
        },
        removeBlockedDate: async (date) => {
            const res = await fetch(`/api/blocked-dates/${date}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error('Error al desbloquear fecha');
            await syncData();
        },

        getBlockedSlots: () => blockedSlotsCache,
        saveBlockedSlot: async (slot) => {
            const res = await fetch('/api/blocked-slots', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ slot })
            });
            if (!res.ok) throw new Error('Error al bloquear horario');
            await syncData();
        },
        removeBlockedSlot: async (slot) => {
            const res = await fetch(`/api/blocked-slots/${encodeURIComponent(slot)}`, {
                method: 'DELETE'
            });
            if (!res.ok) throw new Error('Error al desbloquear horario');
            await syncData();
        },

        // Las sesiones siguen guardándose en sessionStorage porque son locales de la pestaña/sesión
        getClientSession: () => JSON.parse(sessionStorage.getItem('luly_active_client')) || null,
        setClientSession: (client) => sessionStorage.setItem('luly_active_client', JSON.stringify(client)),
        clearClientSession: () => sessionStorage.removeItem('luly_active_client'),

        getAdminSession: () => JSON.parse(sessionStorage.getItem('luly_active_admin')) || null,
        setAdminSession: (isAdmin) => sessionStorage.setItem('luly_active_admin', JSON.stringify(isAdmin)),
        clearAdminSession: () => sessionStorage.removeItem('luly_active_admin')
    };

    // Sincronización de cambios por sondeo periódico (polling)
    async function syncData() {
        try {
            const [usersRes, apptsRes, datesRes, slotsRes] = await Promise.all([
                fetch('/api/users'),
                fetch('/api/appointments'),
                fetch('/api/blocked-dates'),
                fetch('/api/blocked-slots')
            ]);
            
            if (usersRes.ok) usersCache = await usersRes.json();
            if (apptsRes.ok) appointmentsCache = await apptsRes.json();
            if (datesRes.ok) blockedDatesCache = await datesRes.json();
            if (slotsRes.ok) blockedSlotsCache = await slotsRes.json();
            
            refreshUI();
        } catch (err) {
            console.error("Error en sincronización periódica:", err);
        }
    }

    function initRealtimeSync() {
        syncData();
        // Sincronizar cada 5 segundos
        setInterval(syncData, 5000);
    }

    function refreshUI() {
        const activeClient = db.getClientSession();
        const isAdmin = db.getAdminSession();

        if (views.portal.classList.contains('active') && activeClient) {
            renderCalendar();
            renderClientAppointments();
            checkClientActiveAppointment();
        }
        if (views.admin.classList.contains('active') && isAdmin) {
            renderAdminDashboard();
        }
    }

    // Iniciar escucha activa en la base de datos
    initRealtimeSync();

    // ==========================================
    // 2. ENRUTADOR DE VISTAS (SPA ROUTING)
    // ==========================================
    const views = {
        landing: document.getElementById('landing-view'),
        portal: document.getElementById('portal-view'),
        admin: document.getElementById('admin-view')
    };

    const navLinks = {
        home: document.getElementById('link-home'),
        services: document.getElementById('link-services'),
        gallery: document.getElementById('link-gallery'),
        about: document.getElementById('link-about'),
        portal: document.getElementById('link-portal'),
        admin: document.getElementById('link-admin')
    };

    function switchView(targetView) {
        // Cerrar menú móvil si está abierto
        document.getElementById('nav-menu').classList.remove('open');
        document.getElementById('mobile-toggle').classList.remove('active');

        // Ocultar card de promo si se sale de la landing
        const promoCard = document.getElementById('promo-floating-card');
        if (targetView !== 'landing' && promoCard) {
            promoCard.classList.add('hidden');
        }

        // Ocultar todas las secciones
        Object.values(views).forEach(view => view.classList.remove('active'));
        // Quitar clase active de nav links
        Object.values(navLinks).forEach(link => link.classList.remove('active'));

        if (targetView === 'landing') {
            views.landing.classList.add('active');
            navLinks.home.classList.add('active');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } else if (targetView === 'portal') {
            views.portal.classList.add('active');
            navLinks.portal.classList.add('active');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            renderClientPortal();
        } else if (targetView === 'admin') {
            views.admin.classList.add('active');
            navLinks.admin.classList.add('active');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            renderAdminPortal();
        }
    }

    // Configurar listeners de navegación
    navLinks.home.addEventListener('click', (e) => { e.preventDefault(); switchView('landing'); });
    document.getElementById('nav-logo').addEventListener('click', (e) => { e.preventDefault(); switchView('landing'); });
    
    // Navegación con scroll dentro de la landing page
    ['services', 'gallery', 'about'].forEach(sectionId => {
        navLinks[sectionId].addEventListener('click', (e) => {
            if (!views.landing.classList.contains('active')) {
                e.preventDefault();
                switchView('landing');
                setTimeout(() => {
                    const el = document.getElementById(sectionId);
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                }, 100);
            }
        });
    });

    navLinks.portal.addEventListener('click', (e) => { e.preventDefault(); switchView('portal'); });
    navLinks.admin.addEventListener('click', (e) => { e.preventDefault(); switchView('admin'); });

    // Botones de llamada a la acción en la landing
    document.getElementById('hero-btn-book').addEventListener('click', () => switchView('portal'));
    
    document.querySelectorAll('.btn-book-service').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const service = e.target.getAttribute('data-service');
            switchView('portal');
            const selectEl = document.getElementById('booking-service');
            if (selectEl) {
                // Buscar la opción y seleccionarla
                for (let i = 0; i < selectEl.options.length; i++) {
                    if (selectEl.options[i].value === service) {
                        selectEl.selectedIndex = i;
                        break;
                    }
                }
            }
        });
    });

    // Menú móvil
    const mobileToggle = document.getElementById('mobile-toggle');
    const navMenu = document.getElementById('nav-menu');

    mobileToggle.addEventListener('click', () => {
        navMenu.classList.toggle('open');
        mobileToggle.classList.toggle('active');
    });

    // ==========================================
    // 3. TOAST NOTIFICATIONS
    // ==========================================
    const toastContainer = document.getElementById('toast-container');

    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span>${message}</span>
            <button class="toast-close">&times;</button>
        `;

        toastContainer.appendChild(toast);

        // Auto remover
        const removeTimeout = setTimeout(() => {
            toast.style.animation = 'slideIn 0.3s reverse forwards';
            setTimeout(() => toast.remove(), 300);
        }, 4000);

        // Botón cerrar
        toast.querySelector('.toast-close').addEventListener('click', () => {
            clearTimeout(removeTimeout);
            toast.remove();
        });
    }

    // ==========================================
    // 4. PORTAL DE CLIENTES (LOGIN / REGISTRO)
    // ==========================================
    const clientLoginCard = document.getElementById('client-login-card');
    const clientRegisterCard = document.getElementById('client-register-card');
    const clientBookingDashboard = document.getElementById('client-booking-dashboard');
    
    const clientLoginForm = document.getElementById('client-login-form');
    const clientRegisterForm = document.getElementById('client-register-form');
    
    const clientLoginError = document.getElementById('client-login-error');
    const clientRegError = document.getElementById('client-reg-error');

    const clientForgotCard = document.getElementById('client-forgot-card');
    const clientForgotForm = document.getElementById('client-forgot-form');
    const clientForgotInfo = document.getElementById('client-forgot-info');
    const btnForgotWhatsapp = document.getElementById('btn-forgot-whatsapp');

    // Cambiar entre Login y Registro
    document.getElementById('go-to-register').addEventListener('click', (e) => {
        e.preventDefault();
        clientLoginCard.classList.add('hidden');
        clientRegisterCard.classList.remove('hidden');
        updateAuthCardsState();
    });

    document.getElementById('go-to-login').addEventListener('click', (e) => {
        e.preventDefault();
        clientRegisterCard.classList.add('hidden');
        clientLoginCard.classList.remove('hidden');
        updateAuthCardsState();
    });

    // Cambiar a Olvidó Contraseña
    document.getElementById('client-forgot-link').addEventListener('click', (e) => {
        e.preventDefault();
        clientLoginCard.classList.add('hidden');
        clientForgotCard.classList.remove('hidden');
        clientForgotInfo.classList.add('hidden');
        btnForgotWhatsapp.classList.add('hidden');
        clientForgotForm.reset();
        updateAuthCardsState();
    });

    document.getElementById('forgot-back-to-login').addEventListener('click', (e) => {
        e.preventDefault();
        clientForgotCard.classList.add('hidden');
        clientLoginCard.classList.remove('hidden');
        updateAuthCardsState();
    });

    // Recuperar Contraseña
    clientForgotForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clientForgotInfo.classList.add('hidden');
        btnForgotWhatsapp.classList.add('hidden');

        const email = document.getElementById('client-forgot-email').value.trim().toLowerCase();

        clientForgotInfo.innerHTML = `<strong>Recuperación de contraseña vía WhatsApp:</strong> Para recuperar el acceso a tu cuenta registrada, por favor presiona el botón de abajo para enviarnos un mensaje privado por WhatsApp.`;
        clientForgotInfo.style.backgroundColor = 'rgba(229,179,195,0.08)';
        clientForgotInfo.style.borderColor = 'var(--rose-gold)';
        clientForgotInfo.style.color = 'var(--text-primary)';
        clientForgotInfo.classList.remove('hidden');

        // Enlace de WhatsApp
        const message = `Hola Luly Vivas, necesito ayuda para recuperar mi contraseña de acceso para reservar mi turno. Mi correo registrado es: ${email}`;
        btnForgotWhatsapp.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
        btnForgotWhatsapp.classList.remove('hidden');
    });

    document.querySelectorAll('.back-home-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            switchView('landing');
        });
    });

    // Registro de cliente
    clientRegisterForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clientRegError.classList.add('hidden');

        const name = document.getElementById('client-reg-name').value.trim();
        const email = document.getElementById('client-reg-email').value.trim().toLowerCase();
        const password = document.getElementById('client-reg-pass').value;

        // Validaciones básicas
        if (password.length < 6) {
            clientRegError.textContent = 'La contraseña debe tener al menos 6 caracteres.';
            clientRegError.classList.remove('hidden');
            return;
        }

        try {
            const res = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password, name })
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Error al registrar usuario');
            }
            
            const newUser = data.user;
            db.setClientSession(newUser);
            
            clientRegisterForm.reset();
            showToast('Cuenta creada e inicio de sesión exitoso.');
            renderClientPortal();
        } catch (error) {
            console.error("Error al registrar usuario:", error);
            clientRegError.textContent = error.message;
            clientRegError.classList.remove('hidden');
        }
    });

    // Login de cliente
    clientLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clientLoginError.classList.add('hidden');

        const email = document.getElementById('client-login-email').value.trim().toLowerCase();
        const password = document.getElementById('client-login-pass').value;

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Error de credenciales');
            }

            if (data.isAdmin) {
                db.setAdminSession(true);
                clientLoginForm.reset();
                showToast('Ingreso correcto al panel administrativo.');
                switchView('admin');
                return;
            }

            db.setClientSession(data.user);
            clientLoginForm.reset();
            showToast('Inicio de sesión exitoso.');
            renderClientPortal();
        } catch (error) {
            console.error("Error al iniciar sesión:", error);
            clientLoginError.textContent = error.message;
            clientLoginError.classList.remove('hidden');
        }
    });

    // Logout de cliente
    document.getElementById('client-logout-btn').addEventListener('click', () => {
        db.clearClientSession();
        showToast('Sesión cerrada.');
        renderClientPortal();
    });

    // ==========================================
    // CONFIGURACIÓN E INTEGRACIÓN DE GOOGLE SIGN-IN (OAUTH 2.0)
    // ==========================================
    // REEMPLAZA ESTE VALOR CON TU CLIENT ID REAL DE GOOGLE CLOUD CONSOLE
    // Ejemplo: "1234567890-abcdef.apps.googleusercontent.com"
    const GOOGLE_CLIENT_ID = "1049734486540-ku8bh0t2v9kflk0l4bhe7so8qigm63pp.apps.googleusercontent.com";

    const googleLoginModal = document.getElementById('google-login-modal');
    const btnCloseGoogleModal = document.getElementById('btn-close-google-modal');
    const btnCloseGoogleGuide = document.getElementById('btn-close-google-guide');
    const btnGoogleLogin = document.getElementById('btn-google-login');
    const btnGoogleRegister = document.getElementById('btn-google-register');

    let tokenClient = null;

    // Verificar si el Client ID fue configurado por el usuario
    function isGoogleClientIdConfigured() {
        return GOOGLE_CLIENT_ID && 
               GOOGLE_CLIENT_ID !== "YOUR_CLIENT_ID_HERE" && 
               GOOGLE_CLIENT_ID.trim().length > 0;
    }

    // Inicializa dinámicamente el SDK de Google una vez que se carga en el navegador
    function initGoogleClient(callback = null) {
        if (typeof google === 'undefined') {
            if (callback) {
                setTimeout(() => initGoogleClient(callback), 300);
            } else {
                setTimeout(initGoogleClient, 300); // Reintentar hasta que se cargue la librería externa
            }
            return;
        }

        if (isGoogleClientIdConfigured()) {
            try {
                if (!tokenClient) {
                    tokenClient = google.accounts.oauth2.initTokenClient({
                        client_id: GOOGLE_CLIENT_ID,
                        scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
                        callback: (tokenResponse) => {
                            if (tokenResponse && tokenResponse.access_token) {
                                fetchUserInfo(tokenResponse.access_token);
                            }
                        }
                    });
                }
                if (callback) callback();
            } catch (err) {
                console.error("Error al inicializar el SDK de Google OAuth:", err);
            }
        }
    }
    
    // Obtener la información del usuario (nombre, email y foto) de Google usando el Access Token
    function fetchUserInfo(accessToken) {
        showToast("Obteniendo datos de tu cuenta de Google...", "success");
        fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        })
        .then(res => {
            if (!res.ok) throw new Error("Error obteniendo los datos de Google");
            return res.json();
        })
        .then(userInfo => {
            handleGoogleAuthSuccess(userInfo.email, userInfo.name, userInfo.picture);
        })
        .catch(err => {
            console.error("Error al consultar perfil de Google:", err);
            showToast("No se pudo obtener la información de Google.", "error");
        });
    }

    function openGoogleModal() {
        googleLoginModal.classList.remove('hidden');
    }

    function closeGoogleModal() {
        googleLoginModal.classList.add('hidden');
    }

    // Manejar el clic en el botón de Google
    function handleGoogleLoginClick(e) {
        e.preventDefault();
        
        if (!isGoogleClientIdConfigured()) {
            // Si no está configurado, abrir el modal con la guía de configuración detallada
            openGoogleModal();
        } else {
            // Si está configurado, abrir el selector real de cuentas de Google (Pop-up oficial)
            if (tokenClient) {
                tokenClient.requestAccessToken();
            } else {
                showToast("Inicializando Google Sign-In...", "success");
                initGoogleClient(() => {
                    if (tokenClient) {
                        tokenClient.requestAccessToken();
                    } else {
                        showToast("No se pudo iniciar Google Sign-In. Revisa la consola.", "error");
                    }
                });
            }
        }
    }

    // Enlazar eventos de clics
    if (btnGoogleLogin) {
        btnGoogleLogin.addEventListener('click', handleGoogleLoginClick);
    }
    if (btnGoogleRegister) {
        btnGoogleRegister.addEventListener('click', handleGoogleLoginClick);
    }
    if (btnCloseGoogleModal) {
        btnCloseGoogleModal.addEventListener('click', closeGoogleModal);
    }
    if (btnCloseGoogleGuide) {
        btnCloseGoogleGuide.addEventListener('click', closeGoogleModal);
    }

    if (googleLoginModal) {
        googleLoginModal.addEventListener('click', (e) => {
            if (e.target === googleLoginModal) {
                closeGoogleModal();
            }
        });
    }

    // Registrar o iniciar sesión del usuario tras la confirmación de Google
    async function handleGoogleAuthSuccess(email, name, picture) {
        const users = db.getUsers();
        let user = users.find(u => u.email === email);

        try {
            if (!user) {
                // Registrar usuario nuevo de forma automática sin contraseña
                user = {
                    name: name,
                    email: email,
                    isGoogle: true,
                    picture: picture || null
                };
                db.saveUser(user).catch(err => console.error("Error al guardar usuario Google:", err));
                showToast('Cuenta creada con Google exitosamente.');
            } else {
                // Actualizar foto de perfil si cambió
                if (picture && user.picture !== picture) {
                    user.picture = picture;
                    db.saveUser(user).catch(err => console.error("Error al actualizar usuario Google:", err));
                }
                showToast('Inicio de sesión con Google exitoso.');
            }

            db.setClientSession(user);
            closeGoogleModal();
            renderClientPortal();
        } catch (error) {
            console.error("Error en autenticación de Google:", error);
            showToast("Error al procesar la sesión de Google.", "error");
        }
    }

    // Inicializar Google Client
    initGoogleClient();
    // 5. PORTAL DE RESERVAS - LÓGICA DE CALENDARIO
    // ==========================================
    let currentDate = new Date();
    let selectedDate = null;
    let selectedTimeSlot = null;

    const calendarMonthYear = document.getElementById('calendar-month-year');
    const calendarDaysGrid = document.getElementById('calendar-days-grid');
    const prevMonthBtn = document.getElementById('prev-month');
    const nextMonthBtn = document.getElementById('next-month');
    const timeSlotsWrapper = document.getElementById('time-slots-wrapper');
    const slotsGrid = document.getElementById('slots-grid');
    const selectedDateStrSpan = document.getElementById('selected-date-str');
    const btnConfirmBooking = document.getElementById('btn-confirm-booking');

    // Función auxiliar para habilitar/deshabilitar inputs de tarjetas de autenticación y cambiar tipo de contraseña
    function toggleInputs(container, enabled) {
        if (!container) return;
        const inputs = container.querySelectorAll('input, select, textarea, button');
        inputs.forEach(input => {
            if (enabled) {
                input.removeAttribute('disabled');
                // Restaurar el tipo de input original si era una contraseña
                if (input.dataset.originalType) {
                    input.type = input.dataset.originalType;
                }
            } else {
                input.setAttribute('disabled', 'true');
                // Cambiar el tipo a texto para evitar que el navegador lo detecte como contraseña
                if (input.type === 'password') {
                    input.dataset.originalType = 'password';
                    input.type = 'text';
                }
            }
        });
    }

    // Sincronizar el estado de los campos de texto/contraseña según la visibilidad de las tarjetas de autenticación
    function updateAuthCardsState() {
        toggleInputs(clientLoginCard, !clientLoginCard.classList.contains('hidden'));
        toggleInputs(clientRegisterCard, !clientRegisterCard.classList.contains('hidden'));
        toggleInputs(clientForgotCard, !clientForgotCard.classList.contains('hidden'));
    }

    function renderClientPortal() {
        const activeClient = db.getClientSession();

        if (activeClient) {
            // Logueado: Mostrar Dashboard, ocultar login/registro/forgot
            clientLoginCard.classList.add('hidden');
            clientRegisterCard.classList.add('hidden');
            clientForgotCard.classList.add('hidden');
            clientBookingDashboard.classList.remove('hidden');
            
            document.getElementById('client-display-name').textContent = activeClient.name;
            
            // Reiniciar estado de selección de calendario
            selectedDate = null;
            selectedTimeSlot = null;
            timeSlotsWrapper.classList.add('hidden');
            btnConfirmBooking.classList.add('hidden');

            // Ocultar resumen de costos por defecto
            const summaryCard = document.getElementById('booking-cost-summary');
            if (summaryCard) summaryCard.classList.add('hidden');

            // Restaurar selector de tipo de cliente a 'Ya soy cliente'
            const cardTypeExisting = document.getElementById('card-type-existing');
            const cardTypeNew = document.getElementById('card-type-new');
            if (cardTypeExisting && cardTypeNew) {
                cardTypeExisting.classList.add('active');
                cardTypeNew.classList.remove('active');
                cardTypeExisting.querySelector('input[type="radio"]').checked = true;
            }
            
            renderCalendar();
            renderClientAppointments();
            checkClientActiveAppointment();
        } else {
            // No logueado: Mostrar login, ocultar dashboard/registro/forgot
            clientBookingDashboard.classList.add('hidden');
            clientRegisterCard.classList.add('hidden');
            clientForgotCard.classList.add('hidden');
            clientLoginCard.classList.remove('hidden');
        }

        // Sincronizar estado de inputs de tarjetas cliente
        updateAuthCardsState();
    }

    function checkClientActiveAppointment() {
        const activeClient = db.getClientSession();
        if (!activeClient) return;

        const appointments = db.getAppointments();
        const hasActiveAppointment = appointments.some(a => a.email === activeClient.email && (a.status === 'confirmed' || a.status === 'pending_deposit'));
        const msgContainer = document.getElementById('booking-message-container');
        const bookingForm = document.getElementById('booking-form');

        if (hasActiveAppointment) {
            const appt = appointments.find(a => a.email === activeClient.email && (a.status === 'confirmed' || a.status === 'pending_deposit'));
            const statusLabel = appt.status === 'pending_deposit' ? 'pendiente de seña' : 'confirmado';
            msgContainer.innerHTML = `
                <div class="info-banner warning">
                    <svg viewBox="0 0 24 24" width="20" height="20" style="margin-right:10px; flex-shrink:0; color:#e55353;"><path fill="currentColor" d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
                    <span>Ya tenés un turno asignado (${statusLabel}).</span>
                </div>
            `;
            msgContainer.classList.remove('hidden');
            bookingForm.classList.add('form-disabled');
            
            const inputs = bookingForm.querySelectorAll('input, select, button');
            inputs.forEach(input => input.setAttribute('disabled', 'true'));
        } else {
            msgContainer.innerHTML = '';
            msgContainer.classList.add('hidden');
            bookingForm.classList.remove('form-disabled');
            
            const inputs = bookingForm.querySelectorAll('input, select, button');
            inputs.forEach(input => input.removeAttribute('disabled'));
            
            if (!selectedTimeSlot) {
                btnConfirmBooking.classList.add('hidden');
            }
        }
    }

    // Navegación de calendario
    prevMonthBtn.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar();
        timeSlotsWrapper.classList.add('hidden');
        btnConfirmBooking.classList.add('hidden');
        selectedDate = null;
    });

    nextMonthBtn.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar();
        timeSlotsWrapper.classList.add('hidden');
        btnConfirmBooking.classList.add('hidden');
        selectedDate = null;
    });

    const monthNames = [
        "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
        "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
    ];

    function renderCalendar() {
        calendarDaysGrid.innerHTML = '';
        
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();

        // Titulo de mes y año
        calendarMonthYear.textContent = `${monthNames[month]} ${year}`;

        // Obtener el primer día del mes y total de días
        const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Domingo, 1 = Lunes
        // Ajustar a formato: Lunes = 0, Domingo = 6
        const adjustedFirstDay = firstDayIndex === 0 ? 6 : firstDayIndex - 1;
        
        const totalDays = new Date(year, month + 1, 0).getDate();
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const blockedDates = db.getBlockedDates();

        // Celdas vacías del principio
        for (let i = 0; i < adjustedFirstDay; i++) {
            const emptyDiv = document.createElement('div');
            emptyDiv.className = 'calendar-day empty';
            calendarDaysGrid.appendChild(emptyDiv);
        }

        // Crear días del mes
        for (let day = 1; day <= totalDays; day++) {
            const dayDiv = document.createElement('div');
            dayDiv.className = 'calendar-day available';
            dayDiv.textContent = day;

            const thisDate = new Date(year, month, day);
            const dateString = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            
            // Comprobación de Domingo (0 = Domingo en JS estándar)
            const isSunday = thisDate.getDay() === 0;

            // Comprobar si el día está en el pasado
            const isPast = thisDate < today;

            // Comprobar si el día está bloqueado por el admin
            const isBlocked = blockedDates.includes(dateString);

            // Comprobar si es hoy
            const isToday = thisDate.getTime() === today.getTime();

            if (isToday) {
                dayDiv.classList.add('today');
            }

            if (isPast || isSunday || isBlocked) {
                dayDiv.className = 'calendar-day disabled';
                if (isBlocked) {
                    dayDiv.classList.add('blocked');
                }
            } else {
                // Evento click para seleccionar el día
                dayDiv.addEventListener('click', () => {
                    // Remover selección anterior
                    document.querySelectorAll('.calendar-day').forEach(d => d.classList.remove('selected'));
                    dayDiv.classList.add('selected');
                    
                    selectedDate = dateString;
                    selectedTimeSlot = null; // Reiniciar slot seleccionado
                    btnConfirmBooking.classList.add('hidden');
                    
                    selectedDateStrSpan.textContent = `${String(day).padStart(2, '0')}/${String(month + 1).padStart(2, '0')}`;
                    renderTimeSlots(dateString);
                });
            }

            calendarDaysGrid.appendChild(dayDiv);
        }
    }

    // Horarios estándar de Luly
    const standardHours = [
        "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", 
        "12:00", "12:30", "13:00", "13:30", "14:00", "14:30", 
        "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00"
    ];

    function renderTimeSlots(dateString) {
        slotsGrid.innerHTML = '';
        timeSlotsWrapper.classList.remove('hidden');

        const appointments = db.getAppointments();
        const blockedSlots = db.getBlockedSlots();
        
        // Filtrar citas activas para esta fecha específica
        const activeBookings = appointments.filter(a => a.date === dateString && a.status !== 'cancelled');

        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

        standardHours.forEach(hour => {
            // Verificar si el slot ya pasó hoy en el tiempo
            let isPastTime = false;
            if (dateString === todayStr) {
                const [slotHour, slotMin] = hour.split(':').map(Number);
                const currentHour = today.getHours();
                const currentMin = today.getMinutes();
                if (slotHour < currentHour || (slotHour === currentHour && slotMin <= currentMin)) {
                    isPastTime = true;
                }
            }

            if (isPastTime) return; // No mostrar horarios pasados

            const slotDiv = document.createElement('div');
            slotDiv.textContent = `${hour}hs`;
            
            // Verificar si el slot ya está agendado
            const isBooked = activeBookings.some(b => b.time === hour);
            
            // Verificar si el slot cae dentro de algún rango bloqueado por administración
            let isBlocked = false;
            blockedSlots.forEach(slotStr => {
                const [blockDate, range] = slotStr.split('_');
                if (blockDate === dateString && range) {
                    const [start, end] = range.split('-');
                    if (hour >= start && hour <= end) {
                        isBlocked = true;
                    }
                }
            });

            if (isBooked || isBlocked) {
                slotDiv.className = 'time-slot booked';
            } else {
                slotDiv.className = 'time-slot available';
                slotDiv.addEventListener('click', () => {
                    document.querySelectorAll('.time-slot').forEach(s => s.classList.remove('selected'));
                    slotDiv.classList.add('selected');
                    selectedTimeSlot = hour;
                    btnConfirmBooking.classList.remove('hidden');
                });
            }

            slotsGrid.appendChild(slotDiv);
        });
    }

    // Lógica del selector de tipo de cliente y resumen de precios
    const cardTypeExisting = document.getElementById('card-type-existing');
    const cardTypeNew = document.getElementById('card-type-new');
    const bookingServiceSelect = document.getElementById('booking-service');

    function updateCostSummary() {
        const serviceSelect = document.getElementById('booking-service');
        const selectedOption = serviceSelect.options[serviceSelect.selectedIndex];
        const summaryCard = document.getElementById('booking-cost-summary');
        
        if (!selectedOption || selectedOption.value === "") {
            if (summaryCard) summaryCard.classList.add('hidden');
            return null;
        }
        
        if (summaryCard) summaryCard.classList.remove('hidden');
        
        const originalPrice = parseInt(selectedOption.getAttribute('data-price')) || 0;
        const clientTypeEl = document.querySelector('input[name="client-type"]:checked');
        const clientType = clientTypeEl ? clientTypeEl.value : 'existing';
        
        let discount = 0;
        if (clientType === 'new') {
            discount = Math.round(originalPrice * 0.3); // 30% discount
        }
        
        const totalPrice = originalPrice - discount;
        const deposit = Math.min(10000, totalPrice);
        const balance = totalPrice - deposit;
        
        document.getElementById('summary-original-price').textContent = `$${originalPrice.toLocaleString('es-AR')}`;
        const discountRow = document.getElementById('summary-discount-row');
        if (discount > 0) {
            document.getElementById('summary-discount-amount').textContent = `-$${discount.toLocaleString('es-AR')}`;
            discountRow.classList.remove('hidden');
        } else {
            discountRow.classList.add('hidden');
        }
        
        document.getElementById('summary-total-price').textContent = `$${totalPrice.toLocaleString('es-AR')}`;
        document.getElementById('summary-deposit-amount').textContent = `$${deposit.toLocaleString('es-AR')}`;
        document.getElementById('summary-balance-amount').textContent = `$${balance.toLocaleString('es-AR')}`;
        document.getElementById('summary-note-deposit').textContent = `$${deposit.toLocaleString('es-AR')}`;
        
        return {
            originalPrice,
            clientType,
            discount,
            totalPrice,
            deposit,
            balance
        };
    }

    if (cardTypeExisting && cardTypeNew) {
        cardTypeExisting.addEventListener('click', () => {
            cardTypeExisting.classList.add('active');
            cardTypeNew.classList.remove('active');
            const radio = cardTypeExisting.querySelector('input[type="radio"]');
            if (radio) {
                radio.checked = true;
                updateCostSummary();
            }
        });
        
        cardTypeNew.addEventListener('click', () => {
            cardTypeNew.classList.add('active');
            cardTypeExisting.classList.remove('active');
            const radio = cardTypeNew.querySelector('input[type="radio"]');
            if (radio) {
                radio.checked = true;
                updateCostSummary();
            }
        });
    }

    if (bookingServiceSelect) {
        bookingServiceSelect.addEventListener('change', updateCostSummary);
    }

    // Modal para el pago de la seña
    const depositTransferModal = document.getElementById('deposit-transfer-modal');
    const modalCloseDepositBtn = document.getElementById('btn-modal-close-deposit');
    const btnCopyAlias = document.getElementById('btn-copy-alias');
    const btnCopyCbu = document.getElementById('btn-copy-cbu');

    function openDepositTransferModal(appt) {
        const modal = document.getElementById('deposit-transfer-modal');
        const amountSpan = document.getElementById('modal-deposit-amount');
        const sendReceiptBtn = document.getElementById('btn-modal-send-receipt');
        
        if (!modal) return;
        
        const depositAmount = appt.depositPaid || 10000;
        if (amountSpan) amountSpan.textContent = depositAmount.toLocaleString('es-AR');
        
        const [y, m, d] = appt.date.split('-');
        const formattedDate = `${d}/${m}/${y}`;
        
        const clientTypeLabel = appt.clientType === 'new' ? 'Cliente Nuevo (30% OFF)' : 'Ya soy cliente';
        const message = `¡Hola Luly! Reservé un turno para *${appt.service}* el día *${formattedDate}* a las *${appt.time}hs* (${clientTypeLabel}) y ya realicé la transferencia de la seña de *$${depositAmount.toLocaleString('es-AR')}*. Adjunto el comprobante. Mi correo registrado es: ${appt.email}.`;
        
        if (sendReceiptBtn) {
            sendReceiptBtn.href = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
        }
        
        modal.classList.remove('hidden');
    }

    if (modalCloseDepositBtn && depositTransferModal) {
        modalCloseDepositBtn.addEventListener('click', () => {
            depositTransferModal.classList.add('hidden');
        });
    }
    
    if (depositTransferModal) {
        depositTransferModal.addEventListener('click', (e) => {
            if (e.target === depositTransferModal) {
                depositTransferModal.classList.add('hidden');
            }
        });
    }

    if (btnCopyAlias) {
        btnCopyAlias.addEventListener('click', (e) => {
            e.preventDefault();
            const val = btnCopyAlias.getAttribute('data-copy');
            navigator.clipboard.writeText(val)
                .then(() => showToast('¡Alias copiado al portapapeles!'))
                .catch(err => console.error('Error al copiar alias:', err));
        });
    }

    if (btnCopyCbu) {
        btnCopyCbu.addEventListener('click', (e) => {
            e.preventDefault();
            const val = btnCopyCbu.getAttribute('data-copy');
            navigator.clipboard.writeText(val)
                .then(() => showToast('¡CBU copiado al portapapeles!'))
                .catch(err => console.error('Error al copiar CBU:', err));
        });
    }

    // Confirmación del Turno
    const bookingForm = document.getElementById('booking-form');
    
    bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const activeClient = db.getClientSession();
        const service = document.getElementById('booking-service').value;

        if (!activeClient || !service || !selectedDate || !selectedTimeSlot) {
            showToast('Por favor, completa todos los campos del turno.', 'error');
            return;
        }

        // Validar que el cliente no tenga más de un turno activo/confirmado o pendiente de seña
        const appointments = db.getAppointments();
        const hasActiveAppointment = appointments.some(a => a.email === activeClient.email && (a.status === 'confirmed' || a.status === 'pending_deposit'));
        if (hasActiveAppointment) {
            showToast('Ya tenés un turno asignado.', 'error');
            return;
        }

        const costInfo = updateCostSummary() || {
            clientType: 'existing',
            totalPrice: 22000,
            discount: 0,
            deposit: 10000,
            balance: 12000
        };

        const newAppointment = {
            id: 'appt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            name: activeClient.name,
            email: activeClient.email,
            service: service,
            date: selectedDate,
            time: selectedTimeSlot,
            status: 'pending_deposit',
            clientType: costInfo.clientType,
            price: costInfo.totalPrice,
            discount: costInfo.discount,
            depositPaid: costInfo.deposit,
            balance: costInfo.balance,
            createdAt: Date.now()
        };

        try {
            // Elementos de éxito y animaciones
            const successOverlay = document.getElementById('booking-success-overlay');
            const successLogo = document.getElementById('success-logo-anim');
            const successNail = document.getElementById('success-nail-anim');
            const successTitle = document.getElementById('success-title');
            const successSubtitle = document.getElementById('success-subtitle');

            // 1. Mostrar overlay y animación de registro exitoso (giro de uñita SVG)
            if (successOverlay) {
                successOverlay.classList.remove('hidden');
                if (successLogo) {
                    successLogo.className = 'success-logo-img hidden';
                }
                if (successNail) {
                    successNail.classList.remove('hidden');
                    successNail.classList.add('animate-nail-painting');
                }
                if (successTitle) successTitle.textContent = '¡Turno Agendado!';
                if (successSubtitle) successSubtitle.textContent = 'Tu turno se pre-reservó. A continuación te mostraremos los datos para la seña.';
            }

            await db.saveAppointment(newAppointment);

            // Esperar a que la primera animación de uñita termine (2.5s)
            await new Promise(resolve => setTimeout(resolve, 2500));

            // 2. Ejecutar segunda animación (ocultar uña, mostrar logo latiendo y desvaneciéndose)
            if (successNail) {
                successNail.classList.add('hidden');
                successNail.classList.remove('animate-nail-painting');
            }
            if (successLogo) {
                successLogo.className = 'success-logo-img animate-success-reserved';
            }
            if (successTitle) successTitle.textContent = '¡Turno Agendado!';
            if (successSubtitle) successSubtitle.textContent = 'Reserva provisional guardada. ¡Estamos listos!';

            // Esperar a que termine la animación (4.0s)
            await new Promise(resolve => setTimeout(resolve, 4000));

            // Ocultar overlay
            if (successOverlay) {
                successOverlay.classList.add('hidden');
            }

            // Reiniciar estado del formulario
            bookingForm.reset();
            if (cardTypeExisting) {
                cardTypeExisting.classList.add('active');
                cardTypeNew.classList.remove('active');
                cardTypeExisting.querySelector('input[type="radio"]').checked = true;
            }
            const summaryCard = document.getElementById('booking-cost-summary');
            if (summaryCard) summaryCard.classList.add('hidden');

            selectedDate = null;
            selectedTimeSlot = null;
            timeSlotsWrapper.classList.add('hidden');
            btnConfirmBooking.classList.add('hidden');

            renderCalendar();
            renderClientAppointments();
            checkClientActiveAppointment();

            // Abrir el modal de pago de seña
            openDepositTransferModal(newAppointment);
        } catch (error) {
            console.error("Error al reservar turno:", error);
            const successOverlay = document.getElementById('booking-success-overlay');
            if (successOverlay) successOverlay.classList.add('hidden');
            showToast('Error al reservar el turno.', 'error');
        }
    });

    function renderClientAppointments() {
        const activeClient = db.getClientSession();
        const clientBookingsList = document.getElementById('client-bookings-list');
        
        clientBookingsList.innerHTML = '';

        if (!activeClient) return;

        const appointments = db.getAppointments();
        // Filtrar citas de esta clienta y ordenarlas cronológicamente
        const myAppts = appointments
            .filter(a => a.email === activeClient.email)
            .sort((a, b) => {
                const dateA = new Date(`${a.date}T${a.time}`);
                const dateB = new Date(`${b.date}T${b.time}`);
                return dateA - dateB;
            });

        if (myAppts.length === 0) {
            clientBookingsList.innerHTML = '<p class="empty-list-text">No tienes turnos agendados actualmente.</p>';
            return;
        }

        myAppts.forEach(appt => {
            const ticket = document.createElement('div');
            ticket.className = 'booking-ticket';
            
            let statusLabel = 'Confirmado';
            if (appt.status === 'pending_deposit') statusLabel = 'Pendiente de Seña';
            if (appt.status === 'completed') statusLabel = 'Completado';
            if (appt.status === 'cancelled') statusLabel = 'Cancelado';

            // Formatear fecha
            const [y, m, d] = appt.date.split('-');
            const formattedDate = `${d}/${m}/${y}`;

            // Calcular diferencia de horas para permitir cancelación
            const apptDateTime = new Date(`${appt.date}T${appt.time}`);
            const now = new Date();
            const diffMsAppt = apptDateTime.getTime() - now.getTime();
            const diffHoursAppt = diffMsAppt / (1000 * 60 * 60);

            // Obtener createdAt de la cita o extraerlo del id
            let createdAt = appt.createdAt ? new Date(appt.createdAt) : null;
            if (!createdAt) {
                const parts = appt.id.split('_');
                if (parts.length >= 2 && !isNaN(parts[1])) {
                    createdAt = new Date(parseInt(parts[1]));
                }
            }

            let within24hOfBooking = true;
            if (createdAt) {
                const diffMsBooking = now.getTime() - createdAt.getTime();
                const diffHoursBooking = diffMsBooking / (1000 * 60 * 60);
                within24hOfBooking = diffHoursBooking <= 24;
            }

            const canCancel = within24hOfBooking && (diffHoursAppt >= 24);

            let cancellationNote = '';
            if (!canCancel) {
                if (diffHoursAppt < 24) {
                    cancellationNote = 'No se puede cancelar dentro de las 24hs previas al turno';
                } else if (!within24hOfBooking) {
                    cancellationNote = 'Plazo de cancelación vencido (límite 24hs desde la reserva)';
                }
            }

            let actionButtons = '';
            if (appt.status === 'confirmed' || appt.status === 'pending_deposit') {
                if (appt.status === 'pending_deposit') {
                    actionButtons += `<button type="button" class="btn-view-transfer-details" data-appt-id="${appt.id}" style="background: rgba(212, 175, 55, 0.1); border: 1px solid rgba(212, 175, 55, 0.3); border-radius: 4px; color: var(--accent-gold); cursor: pointer; font-size: 0.75rem; padding: 4px 8px; margin-right: 8px; font-weight: 600;">Datos de Seña</button>`;
                }
                if (canCancel) {
                    actionButtons += `<button type="button" class="btn-cancel-ticket" data-appt-id="${appt.id}">Cancelar Turno</button>`;
                }
            }

            ticket.innerHTML = `
                <div class="ticket-header">
                    <span class="ticket-service">${appt.service}</span>
                    <span class="ticket-status ${appt.status}">${statusLabel}</span>
                </div>
                <div class="ticket-details">
                    <p>
                        <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V10h14v10zm-7-7h5v5h-5z"/></svg>
                        <span>Fecha: ${formattedDate}</span>
                    </p>
                    <p>
                        <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>
                        <span>Hora: ${appt.time}hs</span>
                    </p>
                </div>
                ${appt.status === 'confirmed' || appt.status === 'pending_deposit' ? `
                    <div class="ticket-footer" style="flex-direction: column; align-items: stretch; gap: 8px;">
                        <div style="display: flex; justify-content: space-between; align-items: center; width: 100%;">
                            <span class="ticket-note">Dirección: Villa Luzuriaga (Zona Juan Florio)</span>
                            <div style="display: flex; align-items: center;">
                                ${actionButtons}
                            </div>
                        </div>
                        ${!canCancel ? `
                            <span class="cancellation-blocked-note" style="margin-top: 4px;">${cancellationNote}</span>
                        ` : ''}
                    </div>
                ` : ''}
            `;

            // Escuchar evento ver datos de transferencia
            const viewDetailsBtn = ticket.querySelector('.btn-view-transfer-details');
            if (viewDetailsBtn) {
                viewDetailsBtn.addEventListener('click', () => {
                    openDepositTransferModal(appt);
                });
            }

            // Escuchar evento cancelar turno
            const cancelBtn = ticket.querySelector('.btn-cancel-ticket');
            if (cancelBtn) {
                cancelBtn.addEventListener('click', () => {
                    if (confirm('¿Estás seguro de que deseas cancelar este turno?')) {
                        cancelAppointment(appt.id);
                    }
                });
            }

            clientBookingsList.appendChild(ticket);
        });
    }

    async function cancelAppointment(apptId) {
        const appointments = db.getAppointments();
        const appt = appointments.find(a => a.id === apptId);
        if (appt) {
            const apptDateTime = new Date(`${appt.date}T${appt.time}`);
            const now = new Date();
            
            // 1. Verificar anticipación del turno
            const diffMsAppt = apptDateTime.getTime() - now.getTime();
            const diffHoursAppt = diffMsAppt / (1000 * 60 * 60);
            if (diffHoursAppt < 24) {
                showToast('No se puede cancelar el turno dentro de las 24 horas previas al mismo.', 'error');
                return;
            }

            // 2. Verificar plazo de creación (24hs de reserva)
            let createdAt = appt.createdAt ? new Date(appt.createdAt) : null;
            if (!createdAt) {
                const parts = appt.id.split('_');
                if (parts.length >= 2 && !isNaN(parts[1])) {
                    createdAt = new Date(parseInt(parts[1]));
                }
            }
            if (createdAt) {
                const diffMsBooking = now.getTime() - createdAt.getTime();
                const diffHoursBooking = diffMsBooking / (1000 * 60 * 60);
                if (diffHoursBooking > 24) {
                    showToast('Plazo de cancelación vencido (máximo 24 horas desde la reserva).', 'error');
                    return;
                }
            }
        }

        try {
            await db.updateAppointmentStatus(apptId, 'cancelled');
            showToast('El turno ha sido cancelado.', 'error');
        } catch (error) {
            console.error("Error al cancelar turno:", error);
            showToast('Error al cancelar el turno en la base de datos.', 'error');
        }
    }

    // ==========================================
    // 6. PANEL DE ADMINISTRACIÓN (LULY DASHBOARD)
    // ==========================================
    const adminLoginCard = document.getElementById('admin-login-card');
    const adminDashboard = document.getElementById('admin-dashboard');
    const adminLoginForm = document.getElementById('admin-login-form');
    const adminLoginError = document.getElementById('admin-login-error');
    const adminAppointmentsTbody = document.getElementById('admin-appointments-tbody');

    const metricTotalBookings = document.getElementById('metric-total-bookings');
    const metricTotalClients = document.getElementById('metric-total-clients');

    const adminBlockForm = document.getElementById('admin-block-form');
    const blockedDatesUl = document.getElementById('blocked-dates-ul');

    // Cargar panel
    function renderAdminPortal() {
        const isAdmin = db.getAdminSession();

        if (isAdmin) {
            adminLoginCard.classList.add('hidden');
            adminDashboard.classList.remove('hidden');

            renderAdminDashboard();
        } else {
            adminDashboard.classList.add('hidden');
            adminLoginCard.classList.remove('hidden');
        }

        // Desactivar/Activar inputs del card de login de admin
        toggleInputs(adminLoginCard, !adminLoginCard.classList.contains('hidden'));
    }

    // Login Admin
    adminLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        adminLoginError.classList.add('hidden');

        const email = document.getElementById('admin-email').value.trim().toLowerCase();
        const password = document.getElementById('admin-pass').value;

        if (email === 'admin@nailsluly.com' && password === 'luly123') {
            db.setAdminSession(true);
            adminLoginForm.reset();
            showToast('Ingreso correcto al panel administrativo.');
            renderAdminPortal();
        } else {
            adminLoginError.textContent = 'Credenciales administrativas no válidas.';
            adminLoginError.classList.remove('hidden');
        }
    });

    // Logout Admin
    document.getElementById('admin-logout-btn').addEventListener('click', () => {
        db.clearAdminSession();
        showToast('Sesión de administrador finalizada.');
        renderAdminPortal();
    });

    // Carga de datos del Dashboard Admin
    function renderAdminDashboard() {
        const appointments = db.getAppointments();
        const users = db.getUsers();

        // 1. Calcular métricas
        const activeAppts = appointments.filter(a => a.status === 'confirmed' || a.status === 'pending_deposit');
        metricTotalBookings.textContent = activeAppts.length;
        metricTotalClients.textContent = users.length;

        // 2. Renderizar tabla de turnos agendados ordenados por fecha y hora
        adminAppointmentsTbody.innerHTML = '';
        
        const sortedAppts = appointments.sort((a, b) => {
            const dateA = new Date(`${a.date}T${a.time}`);
            const dateB = new Date(`${b.date}T${b.time}`);
            return dateA - dateB;
        });

        if (sortedAppts.length === 0) {
            adminAppointmentsTbody.innerHTML = `
                <tr>
                    <td colspan="6" class="table-empty-row">No hay reservas cargadas en el sistema.</td>
                </tr>
            `;
        } else {
            sortedAppts.forEach(appt => {
                const tr = document.createElement('tr');
                
                let statusBadge = '';
                if (appt.status === 'confirmed') {
                    statusBadge = '<span class="ticket-status confirmed">Activo</span>';
                } else if (appt.status === 'pending_deposit') {
                    statusBadge = '<span class="ticket-status pending_deposit">Pte Seña</span>';
                } else if (appt.status === 'completed') {
                    statusBadge = '<span class="ticket-status completed">Completado</span>';
                } else if (appt.status === 'cancelled') {
                    statusBadge = '<span class="ticket-status cancelled">Cancelado</span>';
                }

                const [y, m, d] = appt.date.split('-');
                const formattedDate = `${d}/${m}/${y}`;

                let clientBadge = '';
                if (appt.clientType === 'new') {
                    clientBadge = ' <span class="badge-client-type new" title="Cliente nuevo (30% OFF)">Nvo 30% OFF</span>';
                } else if (appt.clientType === 'existing') {
                    clientBadge = ' <span class="badge-client-type existing" title="Cliente frecuente">Frecuente</span>';
                }

                let priceInfo = '';
                if (appt.price !== undefined) {
                    priceInfo = `<br><small style="color:var(--text-muted);">Total: $${appt.price.toLocaleString('es-AR')} | Seña: $${appt.depositPaid.toLocaleString('es-AR')}</small>`;
                }

                tr.innerHTML = `
                    <td>
                        <strong>${appt.name}</strong>${clientBadge}
                        <br><small style="color:var(--text-muted);">${appt.email}</small>
                    </td>
                    <td>
                        <strong>${appt.service}</strong>
                        ${priceInfo}
                    </td>
                    <td>${formattedDate}</td>
                    <td>${appt.time}hs</td>
                    <td>${statusBadge}</td>
                    <td>
                        ${appt.status === 'pending_deposit' ? `
                            <button class="btn-table-action confirm-deposit" data-appt-id="${appt.id}" title="Confirmar Seña" style="background-color: var(--accent-gold); color: var(--bg-dark); font-size: 0.85rem; padding: 4px 6px; border-radius: 4px; border: none; cursor: pointer; margin-right: 4px;">💵</button>
                            <button class="btn-table-action cancel" data-appt-id="${appt.id}" title="Cancelar">✗</button>
                        ` : ''}
                        ${appt.status === 'confirmed' ? `
                            <button class="btn-table-action complete" data-appt-id="${appt.id}" title="Completar">✓</button>
                            <button class="btn-table-action cancel" data-appt-id="${appt.id}" title="Cancelar">✗</button>
                        ` : ''}
                        ${appt.status !== 'confirmed' && appt.status !== 'pending_deposit' ? `
                            <span style="color:var(--text-muted);">-</span>
                        ` : ''}
                    </td>
                `;

                // Configurar listeners de acciones sobre la reserva en el panel
                const completeBtn = tr.querySelector('.complete');
                const cancelBtn = tr.querySelector('.cancel');
                const confirmDepositBtn = tr.querySelector('.confirm-deposit');

                if (completeBtn) {
                    completeBtn.addEventListener('click', () => {
                        openReminderModal(appt);
                    });
                }
                if (cancelBtn) {
                    cancelBtn.addEventListener('click', () => {
                        if (confirm('¿Estás seguro de que deseas cancelar este turno?')) {
                            updateAppointmentStatus(appt.id, 'cancelled');
                        }
                    });
                }
                if (confirmDepositBtn) {
                    confirmDepositBtn.addEventListener('click', () => {
                        if (confirm('¿Confirmas que recibiste la seña de este turno?')) {
                            updateAppointmentStatus(appt.id, 'confirmed');
                        }
                    });
                }

                adminAppointmentsTbody.appendChild(tr);
            });
        }

        // 2b. Renderizar tabla de clientes registradas
        const adminClientsTbody = document.getElementById('admin-clients-tbody');
        if (adminClientsTbody) {
            adminClientsTbody.innerHTML = '';
            if (users.length === 0) {
                adminClientsTbody.innerHTML = `
                    <tr>
                        <td colspan="2" class="table-empty-row">No hay clientes registradas en el sistema.</td>
                    </tr>
                `;
            } else {
                users.forEach(u => {
                    const tr = document.createElement('tr');
                    tr.innerHTML = `
                        <td><strong>${u.name}</strong></td>
                        <td>${u.email}</td>
                    `;
                    adminClientsTbody.appendChild(tr);
                });
            }
        }

        // 3. Renderizar lista de fechas bloqueadas
        renderBlockedDatesList();
    }

    async function updateAppointmentStatus(apptId, newStatus) {
        try {
            await db.updateAppointmentStatus(apptId, newStatus);
            let statusLabel = 'actualizado';
            if (newStatus === 'completed') statusLabel = 'completado';
            if (newStatus === 'cancelled') statusLabel = 'cancelado';
            if (newStatus === 'confirmed') statusLabel = 'confirmado';
            showToast(`Turno ${statusLabel} correctamente.`);
        } catch (error) {
            console.error("Error al actualizar estado del turno:", error);
            showToast('Error al actualizar el estado del turno.', 'error');
        }
    }

    // ==========================================
    // LÓGICA DE MODAL DE RECORDATORIOS (WHATSAPP & SERVICE)
    // ==========================================
    let currentApptForReminder = null;
    const reminderModal = document.getElementById('service-reminder-modal');
    const btnCloseReminderModal = document.getElementById('btn-close-reminder-modal');
    const reminderClientName = document.getElementById('reminder-client-name');
    const reminderServiceInput = document.getElementById('reminder-service');
    const reminderDateInput = document.getElementById('reminder-date');
    const reminderTimeInput = document.getElementById('reminder-time');
    const reminderPhoneInput = document.getElementById('reminder-phone');
    const reminderAutoRegister = document.getElementById('reminder-auto-register');
    const reminderModalForm = document.getElementById('reminder-modal-form');
    const btnSkipReminder = document.getElementById('btn-skip-reminder');

    function openReminderModal(appt) {
        currentApptForReminder = appt;
        
        // Cargar datos en el modal
        reminderClientName.textContent = appt.name;
        reminderServiceInput.value = appt.service;
        reminderTimeInput.value = appt.time;
        reminderPhoneInput.value = ''; // Limpiar número anterior
        reminderAutoRegister.checked = true;

        // Sugerir fecha (hoy + 21 días)
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 21);
        const yyyy = futureDate.getFullYear();
        const mm = String(futureDate.getMonth() + 1).padStart(2, '0');
        const dd = String(futureDate.getDate()).padStart(2, '0');
        reminderDateInput.value = `${yyyy}-${mm}-${dd}`;

        reminderModal.classList.remove('hidden');
    }

    function closeReminderModal() {
        reminderModal.classList.add('hidden');
        currentApptForReminder = null;
    }

    if (btnCloseReminderModal) {
        btnCloseReminderModal.addEventListener('click', closeReminderModal);
    }

    if (reminderModal) {
        reminderModal.addEventListener('click', (e) => {
            if (e.target === reminderModal) {
                closeReminderModal();
            }
        });
    }

    if (btnSkipReminder) {
        btnSkipReminder.addEventListener('click', async () => {
            if (currentApptForReminder) {
                try {
                    await db.updateAppointmentStatus(currentApptForReminder.id, 'completed');
                    showToast('Turno completado sin enviar recordatorio.');
                } catch (error) {
                    console.error("Error al completar turno:", error);
                    showToast('Error al completar el turno.', 'error');
                }
                closeReminderModal();
            }
        });
    }

    if (reminderModalForm) {
        reminderModalForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!currentApptForReminder) return;

            const service = reminderServiceInput.value;
            const date = reminderDateInput.value;
            const time = reminderTimeInput.value;
            const phone = reminderPhoneInput.value.trim();
            const autoRegister = reminderAutoRegister.checked;

            try {
                // 1. Completar turno actual
                await db.updateAppointmentStatus(currentApptForReminder.id, 'completed');

                // 2. Auto-registrar nuevo turno si corresponde
                if (autoRegister) {
                    const newAppointment = {
                        id: 'appt_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
                        name: currentApptForReminder.name,
                        email: currentApptForReminder.email,
                        service: service,
                        date: date,
                        time: time,
                        status: 'confirmed'
                    };
                    await db.saveAppointment(newAppointment);
                }

                // 3. Generar mensaje de recordatorio y redirección
                const [y, m, d] = date.split('-');
                const formattedDate = `${d}/${m}/${y}`;
                const message = `¡Hola *${currentApptForReminder.name}*! 🌟 Queríamos recordarte que agendamos tu próximo service de *${service}* para el día *${formattedDate}* a las *${time}*hs. ¡Te esperamos en Nails Luly! 💖💅`;

                let waUrl = '';
                const cleanPhone = phone.replace(/\D/g, '');
                if (cleanPhone) {
                    waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
                } else {
                    waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
                }

                window.open(waUrl, '_blank');

                showToast('Turno completado y redireccionando a WhatsApp.');
                closeReminderModal();
                switchView('landing');
            } catch (error) {
                console.error("Error al completar turno o agendar el service:", error);
                showToast('Error al procesar el turno.', 'error');
            }
        });
    }

    // Limpiar turnos pasados
    document.getElementById('btn-clear-past').addEventListener('click', async () => {
        try {
            const res = await fetch('/api/appointments/past', { method: 'DELETE' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Error al limpiar turnos');
            
            if (data.count > 0) {
                showToast(`Se limpiaron ${data.count} turnos antiguos del sistema.`);
                await syncData();
            } else {
                showToast('No hay turnos antiguos para limpiar.');
            }
        } catch (error) {
            console.error("Error al limpiar turnos pasados:", error);
            showToast('Error al limpiar los turnos en el servidor.', 'error');
        }
    });

    // Limpiar turnos cancelados
    const btnClearCancelled = document.getElementById('btn-clear-cancelled');
    if (btnClearCancelled) {
        btnClearCancelled.addEventListener('click', async () => {
            if (!confirm('¿Estás seguro de que deseas eliminar permanentemente todos los turnos cancelados del sistema?')) {
                return;
            }

            try {
                const res = await fetch('/api/appointments/cancelled', { method: 'DELETE' });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Error al limpiar turnos cancelados');

                if (data.count > 0) {
                    showToast(`Se eliminaron ${data.count} turnos cancelados del sistema.`);
                    await syncData();
                } else {
                    showToast('No hay turnos cancelados para limpiar.');
                }
            } catch (error) {
                console.error("Error al limpiar turnos cancelados:", error);
                showToast('Error al limpiar los turnos cancelados en el servidor.', 'error');
            }
        });
    }

    // Toggle para mostrar/ocultar los campos de rango de horario
    const blockTypeSelect = document.getElementById('block-type');
    const blockTimeRangeWrapper = document.getElementById('block-time-range-wrapper');

    if (blockTypeSelect && blockTimeRangeWrapper) {
        blockTypeSelect.addEventListener('change', (e) => {
            if (e.target.value === 'range') {
                blockTimeRangeWrapper.classList.remove('hidden');
            } else {
                blockTimeRangeWrapper.classList.add('hidden');
            }
        });
    }

    // Formulario de bloqueo de disponibilidad
    adminBlockForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const dateInput = document.getElementById('block-date');
        const typeSelect = document.getElementById('block-type');
        const selectedDateStr = dateInput.value;
        const selectedType = typeSelect.value;

        if (!selectedDateStr) return;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const selectedDateObj = new Date(selectedDateStr + 'T00:00:00');

        if (selectedDateObj < today) {
            showToast('No puedes bloquear una fecha que ya ha pasado.', 'error');
            return;
        }

        const [y, m, d] = selectedDateStr.split('-');
        const formattedDate = `${d}/${m}/${y}`;

        try {
            if (selectedType === 'full') {
                await db.saveBlockedDate(selectedDateStr);
                showToast(`Fecha ${formattedDate} bloqueada por completo.`);
            } else {
                const startSelect = document.getElementById('block-time-start');
                const endSelect = document.getElementById('block-time-end');
                const startVal = startSelect.value;
                const endVal = endSelect.value;

                if (endVal < startVal) {
                    showToast('La hora final no puede ser anterior a la hora inicial.', 'error');
                    return;
                }

                // Guardar en formato AAAA-MM-DD_HH:MM-HH:MM
                await db.saveBlockedSlot(`${selectedDateStr}_${startVal}-${endVal}`);
                
                if (startVal === endVal) {
                    showToast(`Horario ${startVal}hs del ${formattedDate} bloqueado.`);
                } else {
                    showToast(`Franja horaria ${startVal}hs a ${endVal}hs del ${formattedDate} bloqueada.`);
                }
            }
        } catch (error) {
            console.error("Error al guardar bloqueo:", error);
            showToast('Error al guardar el bloqueo en el servidor.', 'error');
        }

        dateInput.value = '';
        typeSelect.value = 'full';
        const startSelect = document.getElementById('block-time-start');
        const endSelect = document.getElementById('block-time-end');
        if (startSelect) startSelect.value = '09:00';
        if (endSelect) endSelect.value = '18:00';
        if (blockTimeRangeWrapper) {
            blockTimeRangeWrapper.classList.add('hidden');
        }
    });

    function renderBlockedDatesList() {
        blockedDatesUl.innerHTML = '';
        const blockedDates = db.getBlockedDates().sort();
        const blockedSlots = db.getBlockedSlots().sort();

        if (blockedDates.length === 0 && blockedSlots.length === 0) {
            blockedDatesUl.innerHTML = '<li class="empty-list-text">No hay fechas ni horarios bloqueados actualmente.</li>';
            return;
        }

        // Renderizar días completos bloqueados
        blockedDates.forEach(date => {
            const li = document.createElement('li');
            li.className = 'blocked-date-item';

            const [y, m, d] = date.split('-');
            const formattedDate = `${d}/${m}/${y}`;

            li.innerHTML = `
                <span><strong>${formattedDate}</strong> - Día Completo</span>
                <button class="btn-remove-block" title="Desbloquear">🗑</button>
            `;

            li.querySelector('.btn-remove-block').addEventListener('click', async () => {
                try {
                    await db.removeBlockedDate(date);
                    showToast(`Fecha ${formattedDate} desbloqueada.`);
                } catch (error) {
                    console.error("Error al desbloquear fecha:", error);
                    showToast('Error al desbloquear en el servidor.', 'error');
                }
            });

            blockedDatesUl.appendChild(li);
        });

        // Renderizar horarios específicos bloqueados (individuales o rangos)
        blockedSlots.forEach(slotStr => {
            const li = document.createElement('li');
            li.className = 'blocked-date-item';

            const [date, rangeStr] = slotStr.split('_');
            const [y, m, d] = date.split('-');
            const formattedDate = `${d}/${m}/${y}`;

            if (rangeStr) {
                const [start, end] = rangeStr.split('-');
                let label = '';
                if (start === end) {
                    label = `A las ${start}hs`;
                } else {
                    label = `De ${start}hs a ${end}hs`;
                }

                li.innerHTML = `
                    <span><strong>${formattedDate}</strong> - ${label}</span>
                    <button class="btn-remove-block" title="Desbloquear">🗑</button>
                `;

                li.querySelector('.btn-remove-block').addEventListener('click', async () => {
                    try {
                        await db.removeBlockedSlot(slotStr);
                        if (start === end) {
                            showToast(`Horario ${start}hs del ${formattedDate} desbloqueado.`);
                        } else {
                            showToast(`Franja horaria ${start}hs a ${end}hs del ${formattedDate} desbloqueada.`);
                        }
                    } catch (error) {
                        console.error("Error al desbloquear slot:", error);
                        showToast('Error al desbloquear en el servidor.', 'error');
                    }
                });
            }

            blockedDatesUl.appendChild(li);
        });
    }

    // ==========================================
    // 7. INICIALIZADOR DE DATOS DE DEMOSTRACIÓN (OPCIONAL)
    // ==========================================
    function initializeDemoData() {
        const users = db.getUsers();
        const appointments = db.getAppointments();

        // Si es la primera ejecución y no hay usuarios, crear un cliente ficticio
        if (users.length === 0) {
            db.saveUser({
                name: "Maria de Lujan",
                email: "maria@gmail.com"
            });
        }

        // Si no hay turnos, crear algunos para dar realismo a la agenda
        if (appointments.length === 0) {
            const todayStr = new Date().toISOString().split('T')[0];
            
            // Turno de hoy
            db.saveAppointment({
                id: 'demo_1',
                name: "Maria de Lujan",
                email: "maria@gmail.com",
                service: "Kapping Gel",
                date: todayStr,
                time: "10:30",
                status: 'confirmed',
                clientType: 'existing',
                price: 18000,
                discount: 0,
                depositPaid: 10000,
                balance: 8000
            });

            // Turno completado simulado ayer
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayStr = yesterday.toISOString().split('T')[0];
            db.saveAppointment({
                id: 'demo_2',
                name: "Estela Gomez",
                email: "estela@gmail.com",
                service: "Uñas Gelificadas",
                date: yesterdayStr,
                time: "15:30",
                status: 'completed',
                clientType: 'new',
                price: 15400,
                discount: 6600,
                depositPaid: 10000,
                balance: 5400
            });
        }
    }

    // Arrancar demo e inicializar la primera vista activa
    // initializeDemoData(); // Desactivado para producción con Firebase
    switchView('landing');

    // ==========================================
    // 8. GALERÍA DE TRABAJOS - FILTROS DINÁMICOS
    // ==========================================
    const filterBtns = document.querySelectorAll('.filter-btn');
    const galleryItems = document.querySelectorAll('.gallery-item');

    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            // Remover active del botón previo
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const filterValue = btn.getAttribute('data-filter');

            galleryItems.forEach(item => {
                const category = item.getAttribute('data-category');
                
                if (filterValue === 'all' || category === filterValue) {
                    item.classList.add('show');
                } else {
                    item.classList.remove('show');
                }
            });
        });
    });

    // ==========================================
    // 9. ANIMACIÓN AL HACER SCROLL (REVEAL)
    // ==========================================
    const revealElements = document.querySelectorAll('.reveal');
    
    const revealOnScroll = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                observer.unobserve(entry.target); // Solo animar una vez
            }
        });
    }, {
        threshold: 0.1
    });

    revealElements.forEach(el => {
        revealOnScroll.observe(el);
    });

    // ==========================================
    // NOTIFICACIÓN DE PROMO DE JULIO
    // ==========================================
    const promoCard = document.getElementById('promo-floating-card');
    const btnClosePromo = document.getElementById('btn-close-promo');
    const btnPromoBook = document.getElementById('btn-promo-book');

    function initPromoNotification() {
        if (!promoCard) return;

        // Si ya fue cerrada en esta sesión, no hacer nada
        if (sessionStorage.getItem('luly_promo_dismissed') === 'true') {
            return;
        }

        // Mostrar con un retraso de 1.5 segundos
        setTimeout(() => {
            // Solo mostrar si seguimos en la vista landing
            if (views.landing.classList.contains('active')) {
                promoCard.classList.remove('hidden');
            }
        }, 1500);
    }

    if (btnClosePromo) {
        btnClosePromo.addEventListener('click', () => {
            promoCard.classList.add('hidden');
            sessionStorage.setItem('luly_promo_dismissed', 'true');
        });
    }

    if (btnPromoBook) {
        btnPromoBook.addEventListener('click', () => {
            promoCard.classList.add('hidden');
            switchView('portal');
        });
    }

    // Inicializar promo
    initPromoNotification();

});

