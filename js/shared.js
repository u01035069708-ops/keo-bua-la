// Shared state management using localStorage
const KEYS = {
    BALANCE: 'rps_balance',
    DEPOSITS: 'rps_deposit_requests',
    HISTORY: 'rps_game_history'
};

// Initialize localStorage values if not exist
if (localStorage.getItem(KEYS.BALANCE) === null) {
    localStorage.setItem(KEYS.BALANCE, '0');
}
if (localStorage.getItem(KEYS.DEPOSITS) === null) {
    localStorage.setItem(KEYS.DEPOSITS, JSON.stringify([]));
}
if (localStorage.getItem(KEYS.HISTORY) === null) {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify([]));
}

// Balance Helpers
function getBalance() {
    return parseFloat(localStorage.getItem(KEYS.BALANCE)) || 0;
}

function updateBalance(amount) {
    const current = getBalance();
    const next = Math.max(0, current + amount);
    localStorage.setItem(KEYS.BALANCE, next.toString());
    // Trigger storage event manually for same-page listeners
    window.dispatchEvent(new Event('storage'));
    return next;
}

// Deposit Request Helpers
function getDepositRequests() {
    return JSON.parse(localStorage.getItem(KEYS.DEPOSITS)) || [];
}

function saveDepositRequests(requests) {
    localStorage.setItem(KEYS.DEPOSITS, JSON.stringify(requests));
    window.dispatchEvent(new Event('storage'));
}

function getTodayDepositTotal() {
    const requests = getDepositRequests();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return requests
        .filter(req => {
            const reqDate = new Date(req.timestamp);
            // Count pending or approved requests created today. Exclude rejected ones.
            return reqDate >= startOfToday && req.status !== 'rejected';
        })
        .reduce((sum, req) => sum + req.amount, 0);
}

function addDepositRequest(amount) {
    const limit = 1000000;
    const todayTotal = getTodayDepositTotal();
    
    if (todayTotal + amount > limit) {
        return {
            success: false,
            message: `Tổng số tiền nạp hôm nay vượt quá giới hạn. Bạn chỉ có thể nạp thêm tối đa ${(limit - todayTotal).toLocaleString('vi-VN')} VNĐ hôm nay.`
        };
    }

    const requests = getDepositRequests();
    const newRequest = {
        id: 'dep_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        amount: amount,
        status: 'pending',
        timestamp: new Date().toISOString()
    };
    
    requests.unshift(newRequest); // Add to beginning
    saveDepositRequests(requests);

    return {
        success: true,
        message: `Yêu cầu nạp ${amount.toLocaleString('vi-VN')} VNĐ đã được gửi đến Admin.`,
        request: newRequest
    };
}

function approveDepositRequest(id) {
    const requests = getDepositRequests();
    const reqIndex = requests.findIndex(r => r.id === id);
    if (reqIndex !== -1 && requests[reqIndex].status === 'pending') {
        requests[reqIndex].status = 'approved';
        requests[reqIndex].processedAt = new Date().toISOString();
        
        // Add to user balance
        updateBalance(requests[reqIndex].amount);
        saveDepositRequests(requests);
        return true;
    }
    return false;
}

// Reject Deposit Request
function rejectDepositRequest(id) {
    const requests = getDepositRequests();
    const reqIndex = requests.findIndex(r => r.id === id);
    if (reqIndex !== -1 && requests[reqIndex].status === 'pending') {
        requests[reqIndex].status = 'rejected';
        requests[reqIndex].processedAt = new Date().toISOString();
        saveDepositRequests(requests);
        return true;
    }
    return false;
}

// Game History Helpers
function getGameHistory() {
    return JSON.parse(localStorage.getItem(KEYS.HISTORY)) || [];
}

function addGameRecord(playerChoice, computerChoice, result) {
    const history = getGameHistory();
    const record = {
        id: 'game_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
        playerChoice,
        computerChoice,
        result, // 'win' | 'lose' | 'draw'
        timestamp: new Date().toISOString()
    };
    history.unshift(record); // Add to beginning
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
    window.dispatchEvent(new Event('storage'));
    return record;
}

// Format currency
function formatVND(amount) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
}
