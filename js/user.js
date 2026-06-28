// User side script
document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const playerVisual = document.getElementById('player-visual');
    const computerVisual = document.getElementById('computer-visual');
    const resultBanner = document.getElementById('result-banner');
    const choiceButtons = document.querySelectorAll('.choice-btn');
    const userBalanceEl = document.getElementById('user-balance');
    const depositForm = document.getElementById('deposit-form');
    const depositAmountInput = document.getElementById('deposit-amount');
    const depositHistoryBody = document.getElementById('deposit-history-body');
    const toastContainer = document.getElementById('toast-container');

    const PLAY_COST = 20000;
    const EMOJIS = {
        bua: '✊',
        keo: '✌️',
        la: '✋'
    };

    // Initialize UI
    updateUI();

    // Listen to changes from Admin page (localStorage synchronization)
    window.addEventListener('storage', () => {
        updateUI();
    });

    // Handle Game Choice
    choiceButtons.forEach(button => {
        button.addEventListener('click', () => {
            const playerChoice = button.dataset.choice;
            playGame(playerChoice);
        });
    });

    // Handle Deposit Request
    depositForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const amount = parseInt(depositAmountInput.value, 10);
        
        if (isNaN(amount) || amount < 1000) {
            showToast('Số tiền nạp tối thiểu là 1.000 VNĐ', 'error');
            return;
        }

        const result = addDepositRequest(amount);
        if (result.success) {
            showToast(result.message, 'success');
            depositAmountInput.value = '';
            updateUI();
        } else {
            showToast(result.message, 'error');
        }
    });

    // Core Game Logic
    function playGame(playerChoice) {
        // 1. Check balance
        const balance = getBalance();
        if (balance < PLAY_COST) {
            showToast('Số dư tài khoản không đủ để chơi! Hãy nạp thêm tiền.', 'warning');
            
            resultBanner.textContent = 'VUI LÒNG NẠP TIỀN ĐỂ TIẾP TỤC ĐẤU';
            resultBanner.className = 'result-banner result-lose show';
            return;
        }

        // Disable buttons during play
        setButtonsDisabled(true);

        // Deduct play cost
        updateBalance(-PLAY_COST);
        updateUI();

        // 2. Set visuals to "shaking rock" state
        playerVisual.textContent = '✊';
        computerVisual.textContent = '✊';
        
        playerVisual.classList.add('shake-left');
        computerVisual.classList.add('shake-right');
        
        resultBanner.textContent = 'OĂN TÙ TÌ RA CÁI GÌ RA CÁI NÀY...';
        resultBanner.className = 'result-banner show';

        // 3. Game animation delay
        setTimeout(() => {
            // Remove animation classes
            playerVisual.classList.remove('shake-left');
            computerVisual.classList.remove('shake-right');

            // Computer choices
            const choices = ['bua', 'keo', 'la'];
            const computerChoice = choices[Math.floor(Math.random() * choices.length)];

            // Reveal choices
            playerVisual.textContent = EMOJIS[playerChoice];
            computerVisual.textContent = EMOJIS[computerChoice];

            // 4. Calculate results
            let result = 'draw'; // draw, win, lose
            if (playerChoice === computerChoice) {
                result = 'draw';
            } else if (
                (playerChoice === 'bua' && computerChoice === 'keo') ||
                (playerChoice === 'keo' && computerChoice === 'la') ||
                (playerChoice === 'la' && computerChoice === 'bua')
            ) {
                result = 'win';
            } else {
                result = 'lose';
            }

            // 5. Update state and balance based on results
            let rewardMsg = '';
            if (result === 'win') {
                updateBalance(PLAY_COST * 2); // win back double
                rewardMsg = `Bạn thắng (+${formatVND(PLAY_COST * 2)})!`;
                resultBanner.textContent = `🎉 CHIẾN THẮNG! Máy ra ${translateChoice(computerChoice)}`;
                resultBanner.className = 'result-banner result-win show';
                showToast(rewardMsg, 'success');
            } else if (result === 'lose') {
                rewardMsg = `Bạn thua (-${formatVND(PLAY_COST)})!`;
                resultBanner.textContent = `😢 THẤT BẠI! Máy ra ${translateChoice(computerChoice)}`;
                resultBanner.className = 'result-banner result-lose show';
                showToast(rewardMsg, 'error');
            } else {
                updateBalance(PLAY_COST); // return play cost
                rewardMsg = `Hòa nhau (Hoàn phí)!`;
                resultBanner.textContent = `🤝 HÒA NHAU! Máy cũng ra ${translateChoice(computerChoice)}`;
                resultBanner.className = 'result-banner result-draw show';
            }

            // Save history record
            addGameRecord(playerChoice, computerChoice, result);
            
            // Refresh balance and status
            updateUI();
            setButtonsDisabled(false);

        }, 1500); // Shaking animation duration
    }

    // Helper functions
    function updateUI() {
        // Update balance
        userBalanceEl.textContent = formatVND(getBalance());

        // Update history table
        const requests = getDepositRequests();
        if (requests.length === 0) {
            depositHistoryBody.innerHTML = `<tr><td colspan="2" class="empty-msg">Chưa có yêu cầu nào</td></tr>`;
            return;
        }

        depositHistoryBody.innerHTML = requests
            .slice(0, 5) // display last 5 requests
            .map(req => {
                let statusBadge = '';
                if (req.status === 'pending') {
                    statusBadge = '<span class="badge badge-pending">Chờ duyệt</span>';
                } else if (req.status === 'approved') {
                    statusBadge = '<span class="badge badge-approved">Thành công</span>';
                } else {
                    statusBadge = '<span class="badge badge-rejected">Bị hủy</span>';
                }
                
                return `
                    <tr>
                        <td><strong>${formatVND(req.amount)}</strong><br><small style="color: var(--text-secondary); font-size: 0.7rem;">${new Date(req.timestamp).toLocaleTimeString('vi-VN')}</small></td>
                        <td>${statusBadge}</td>
                    </tr>
                `;
            })
            .join('');
    }

    function translateChoice(choice) {
        if (choice === 'bua') return 'BÚA';
        if (choice === 'keo') return 'KÉO';
        return 'LÁ';
    }

    function setButtonsDisabled(disabled) {
        choiceButtons.forEach(btn => {
            btn.disabled = disabled;
            btn.style.opacity = disabled ? '0.6' : '1';
            btn.style.cursor = disabled ? 'not-allowed' : 'pointer';
        });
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
