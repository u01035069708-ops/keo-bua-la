// Admin panel script
document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const statTotalGames = document.getElementById('stat-total-games');
    const statWinGames = document.getElementById('stat-win-games');
    const statLoseGames = document.getElementById('stat-lose-games');
    const statDrawGames = document.getElementById('stat-draw-games');
    
    const gameHistoryBody = document.getElementById('game-history-body');
    const pendingRequestsList = document.getElementById('pending-requests-list');
    const transactionLogBody = document.getElementById('transaction-log-body');
    const toastContainer = document.getElementById('toast-container');

    // Login DOM Elements
    const adminLoginCard = document.getElementById('admin-login-card');
    const adminDashboard = document.getElementById('admin-dashboard');
    const adminLoginForm = document.getElementById('admin-login-form');
    const adminUsernameInput = document.getElementById('admin-username');
    const adminPasswordInput = document.getElementById('admin-password');
    const adminLogoutBtn = document.getElementById('admin-logout-btn');

    const EMOJIS = {
        bua: '✊ Búa',
        keo: '✌️ Kéo',
        la: '✋ Lá'
    };

    // Authentication Checks
    checkLoginState();

    // Listen to changes from User page (localStorage synchronization)
    window.addEventListener('storage', () => {
        if (sessionStorage.getItem('admin_logged_in') === 'true') {
            updateDashboard();
        }
    });

    // Handle Login Form Submit
    adminLoginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = adminUsernameInput.value.trim();
        const password = adminPasswordInput.value;

        if (username === 'admin' && password === 'admin1234') {
            sessionStorage.setItem('admin_logged_in', 'true');
            showToast('Đăng nhập hệ thống Admin thành công!', 'success');
            adminUsernameInput.value = '';
            adminPasswordInput.value = '';
            checkLoginState();
        } else {
            showToast('Tên đăng nhập hoặc mật khẩu không đúng!', 'error');
        }
    });

    // Handle Logout Action
    adminLogoutBtn.addEventListener('click', (e) => {
        e.preventDefault();
        sessionStorage.removeItem('admin_logged_in');
        showToast('Bạn đã đăng xuất khỏi phiên làm việc.', 'warning');
        checkLoginState();
    });

    function checkLoginState() {
        const isLoggedIn = sessionStorage.getItem('admin_logged_in') === 'true';
        if (isLoggedIn) {
            adminLoginCard.style.display = 'none';
            adminDashboard.style.display = 'grid';
            adminLogoutBtn.style.display = 'inline-block';
            updateDashboard();
        } else {
            adminLoginCard.style.display = 'block';
            adminDashboard.style.display = 'none';
            adminLogoutBtn.style.display = 'none';
        }
    }

    function updateDashboard() {
        renderStats();
        renderGameLogs();
        renderPendingRequests();
        renderTransactionLogs();
    }

    // Render Stats
    function renderStats() {
        const history = getGameHistory();
        const total = history.length;
        const wins = history.filter(g => g.result === 'win').length;
        const losses = history.filter(g => g.result === 'lose').length;
        const draws = history.filter(g => g.result === 'draw').length;

        statTotalGames.textContent = total;
        statWinGames.textContent = wins;
        statLoseGames.textContent = losses;
        statDrawGames.textContent = draws;
    }

    // Render Game Logs
    function renderGameLogs() {
        const history = getGameHistory();
        
        if (history.length === 0) {
            gameHistoryBody.innerHTML = `
                <tr>
                    <td colspan="4" class="empty-msg">Chưa có trận đấu nào diễn ra</td>
                </tr>
            `;
            return;
        }

        gameHistoryBody.innerHTML = history
            .map(game => {
                let resultBadge = '';
                if (game.result === 'win') {
                    resultBadge = '<span class="badge badge-win">Thắng</span>';
                } else if (game.result === 'lose') {
                    resultBadge = '<span class="badge badge-lose">Thua</span>';
                } else {
                    resultBadge = '<span class="badge badge-draw">Hòa</span>';
                }

                const gameTime = new Date(game.timestamp).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                });

                return `
                    <tr>
                        <td><small style="color: var(--text-secondary);">${gameTime}</small></td>
                        <td>${EMOJIS[game.playerChoice] || game.playerChoice}</td>
                        <td>${EMOJIS[game.computerChoice] || game.computerChoice}</td>
                        <td>${resultBadge}</td>
                    </tr>
                `;
            })
            .join('');
    }

    // Render Pending Requests
    function renderPendingRequests() {
        const requests = getDepositRequests();
        const pending = requests.filter(r => r.status === 'pending');

        if (pending.length === 0) {
            pendingRequestsList.innerHTML = `<div class="empty-msg">Không có yêu cầu nào chờ duyệt</div>`;
            return;
        }

        pendingRequestsList.innerHTML = pending
            .map(req => {
                const reqTime = new Date(req.timestamp).toLocaleString('vi-VN');
                return `
                    <div class="stat-item" style="text-align: left; display: flex; justify-content: space-between; align-items: center; gap: 1rem; border-color: var(--warning);">
                        <div>
                            <div style="font-weight: 700; font-size: 1.1rem; color: var(--warning);">${formatVND(req.amount)}</div>
                            <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.25rem;">Gửi lúc: ${reqTime}</div>
                        </div>
                        <div class="action-group">
                            <button class="action-btn approve" data-id="${req.id}">Duyệt</button>
                            <button class="action-btn reject" data-id="${req.id}">Hủy</button>
                        </div>
                    </div>
                `;
            })
            .join('');

        // Attach event listeners to buttons
        const approveBtns = pendingRequestsList.querySelectorAll('.approve');
        const rejectBtns = pendingRequestsList.querySelectorAll('.reject');

        approveBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.dataset.id;
                handleApprove(id);
            });
        });

        rejectBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = e.target.dataset.id;
                handleReject(id);
            });
        });
    }

    // Render Transaction Logs (Approved & Rejected)
    function renderTransactionLogs() {
        const requests = getDepositRequests();
        const processed = requests.filter(r => r.status !== 'pending');

        if (processed.length === 0) {
            transactionLogBody.innerHTML = `
                <tr>
                    <td colspan="2" class="empty-msg">Chưa duyệt giao dịch nào</td>
                </tr>
            `;
            return;
        }

        transactionLogBody.innerHTML = processed
            .slice(0, 10) // display last 10 transactions
            .map(req => {
                let badge = '';
                if (req.status === 'approved') {
                    badge = '<span class="badge badge-approved">Đã duyệt</span>';
                } else {
                    badge = '<span class="badge badge-rejected">Đã từ chối</span>';
                }

                const procTime = req.processedAt 
                    ? new Date(req.processedAt).toLocaleTimeString('vi-VN') 
                    : new Date(req.timestamp).toLocaleTimeString('vi-VN');

                return `
                    <tr>
                        <td>
                            <strong>${formatVND(req.amount)}</strong>
                            <br>
                            <small style="color: var(--text-secondary); font-size: 0.7rem;">Lúc: ${procTime}</small>
                        </td>
                        <td style="text-align: right; vertical-align: middle;">
                            ${badge}
                        </td>
                    </tr>
                `;
            })
            .join('');
    }

    // Handle Approvals
    function handleApprove(id) {
        const requests = getDepositRequests();
        const req = requests.find(r => r.id === id);
        
        if (req && approveDepositRequest(id)) {
            showToast(`Đã duyệt thành công yêu cầu nạp ${formatVND(req.amount)}!`, 'success');
            updateDashboard();
        } else {
            showToast('Không thể xử lý yêu cầu nạp tiền này', 'error');
        }
    }

    // Handle Rejections
    function handleReject(id) {
        const requests = getDepositRequests();
        const req = requests.find(r => r.id === id);
        
        if (req && rejectDepositRequest(id)) {
            showToast(`Đã từ chối yêu cầu nạp ${formatVND(req.amount)}.`, 'warning');
            updateDashboard();
        } else {
            showToast('Không thể xử lý yêu cầu nạp tiền này', 'error');
        }
    }

    // Custom Toast Notification System
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        let icon = 'ℹ️';
        if (type === 'success') icon = '✅';
        if (type === 'error') icon = '❌';
        if (type === 'warning') icon = '⚠️';

        toast.innerHTML = `<span>${icon}</span> <span>${message}</span>`;
        toastContainer.appendChild(toast);

        // Animate in
        setTimeout(() => toast.classList.add('show'), 10);

        // Remove after delay
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 400);
        }, 3500);
    }
});
