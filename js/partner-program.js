(() => {
    const root = document.querySelector('[data-partner-program]');
    if (!root) return;

    const find = (selector) => root.querySelector(selector);
    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const onDay = (offset) => {
        const date = new Date(today);
        date.setDate(date.getDate() + offset);
        return date;
    };
    const validUntil = (date) => {
        const expiry = new Date(date);
        expiry.setFullYear(expiry.getFullYear() + 1);
        if (expiry.getMonth() !== date.getMonth()) expiry.setDate(0);
        return expiry;
    };
    const formatDate = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' });
    const formatMonth = new Intl.DateTimeFormat('en-GB', { month: 'short' });
    const formatPeriod = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });
    const euros = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });
    const money = (cents) => euros.format(cents / 100);

    const code = 'MARIA10';
    const link = 'https://omg-pmu.eu/?ref=MARIA10';
    const orders = [
        [28412, -4, 18000, 900, 'Pending'],
        [28390, -19, 16000, 800, 'Under review'],
        [28307, -35, 40000, 2000, 'Available'],
        [28155, -54, 10000, 500, 'Reduced'],
        [27980, -105, 7560, 0, 'Cancelled'],
        [24410, -360, 6000, 300, 'Available'],
    ];
    const transactions = [
        [-390, 'Credit earned', 400, 'Order #24002'],
        [-345, 'Credit earned', 300, 'Order #24410'],
        [-40, 'Credit earned', 1000, 'Order #28155'],
        [-26, 'Expired', -400, 'Order #24002'],
        [-21, 'Credit earned', 2000, 'Order #28307'],
        [-17, 'Used in order', -1200, 'Order #28332'],
        [-13, 'Reduced after return', -500, 'Order #28155'],
        [-9, 'Restored after return', 200, 'Order #28332'],
        [-6, 'Manual adjustment', 100, 'Balance correction'],
    ];
    let balance = 0;
    const history = transactions.map(([offset, type, amount, reference]) => {
        const date = onDay(offset);
        balance += amount;
        return { date, type, amount, reference, balance, expiry: type === 'Credit earned' ? validUntil(date) : null };
    });
    const totals = {
        available: balance,
        pending: orders.filter((order) => order[4] === 'Pending').reduce((sum, order) => sum + order[3], 0),
        used: 1200,
        earned: history.filter((row) => row.type === 'Credit earned').reduce((sum, row) => sum + row.amount, 0),
        expiring: 300,
    };
    const expiry = history.find((row) => row.reference === 'Order #24410').expiry;
    find('[data-credit-expiry]').textContent = formatDate.format(expiry);

    const state = find('[data-partner-state]');
    const orderStatus = find('[data-order-status]');
    const orderPeriod = find('[data-order-period]');
    const operation = find('[data-operation-type]');
    const promo = find('[data-demo-promo]');
    const useCredit = find('[data-use-credit]');
    const inactive = {
        pending: 'Application under review. Your referral tools and credit will be available once your application is approved.',
        rejected: 'Application declined. Contact OMG support if you have questions about the decision.',
        suspended: 'Participation suspended. Referral tools and credit redemption are currently unavailable.',
    };
    const badgeClass = {
        Pending: 'pending', Available: 'available', Reduced: 'reduced',
        Cancelled: 'cancelled', 'Under review': 'review',
    };

    function addRow(body, values) {
        const row = body.insertRow();
        values.forEach(([value, cssClass]) => {
            const cell = row.insertCell();
            if (cssClass) cell.className = cssClass;
            cell.append(value);
        });
    }

    function renderOrders() {
        const limit = Number(orderPeriod.value);
        const cutoff = onDay(-limit);
        if (limit === 365) cutoff.setFullYear(today.getFullYear() - 1, today.getMonth(), today.getDate());
        const rows = state.value === 'active' ? orders.filter((order) =>
            (!orderStatus.value || order[4] === orderStatus.value) &&
            (!limit || onDay(order[1]) >= cutoff)
        ) : [];
        const body = find('[data-partner-orders]');
        body.replaceChildren();
        rows.forEach(([number, offset, eligible, credit, status]) => {
            const badge = document.createElement('span');
            badge.className = `acc__badge partner-badge--${badgeClass[status]}`;
            badge.textContent = status;
            addRow(body, [[`#${number}`], [formatDate.format(onDay(offset))], [money(eligible), 'is-num'],
                [money(credit), 'is-num'], [badge]]);
        });
        find('[data-orders-table]').hidden = !rows.length;
        find('[data-orders-empty]').hidden = !!rows.length;
    }

    function renderHistory() {
        const rows = state.value === 'active'
            ? history.filter((row) => !operation.value || row.type === operation.value).reverse() : [];
        const body = find('[data-partner-history]');
        body.replaceChildren();
        rows.forEach((row) => {
            const sign = row.amount < 0 ? '−' : '+';
            addRow(body, [[formatDate.format(row.date)], [`${row.type} · ${row.reference}`],
                [sign + money(Math.abs(row.amount)), `is-num ${row.amount < 0 ? 'is-minus' : 'is-plus'}`],
                [row.expiry ? formatDate.format(row.expiry) : '—'], [money(row.balance), 'is-num']]);
        });
        find('[data-history-table]').hidden = !rows.length;
        find('[data-history-empty]').hidden = !!rows.length;
    }

    function renderChart() {
        const months = Array.from({ length: 12 }, (_, i) => {
            const date = new Date(today.getFullYear(), today.getMonth() - 11 + i, 1);
            const amount = state.value === 'active' ? history.filter((row) =>
                row.type === 'Credit earned' && row.date.getFullYear() === date.getFullYear() &&
                row.date.getMonth() === date.getMonth()
            ).reduce((sum, row) => sum + row.amount, 0) : 0;
            return { date, amount };
        });
        const max = Math.max(1, ...months.map((month) => month.amount));
        find('[data-partner-period]').textContent = `${formatPeriod.format(months[0].date)} – ${formatPeriod.format(today)}`;
        const chart = find('[data-partner-chart]');
        const details = find('[data-partner-months]');
        const labels = find('[data-partner-chart-labels]');
        chart.replaceChildren();
        details.replaceChildren();
        labels.replaceChildren();
        months.forEach(({ date, amount }) => {
            const bar = document.createElement('span');
            bar.style.setProperty('--height', `${100 * amount / max}%`);
            bar.title = `${formatPeriod.format(date)}: ${money(amount)}`;
            chart.append(bar);
            const month = document.createElement('li');
            month.textContent = bar.title;
            details.append(month);
            const label = document.createElement('span');
            label.textContent = formatMonth.format(date);
            labels.append(label);
        });
    }

    function renderCheckout() {
        const available = state.value === 'active' ? totals.available : 0;
        useCredit.disabled = promo.checked || !available;
        if (useCredit.disabled) useCredit.checked = false;
        find('[data-checkout-available]').textContent = money(available);
        find('[data-checkout-used]').textContent = money(useCredit.checked ? Math.min(available, 2200) : 0);
        find('#partner-checkout-note').textContent = promo.checked
            ? 'Remove the promo code to use OMG Credit.'
            : available ? 'Credit applies to eligible products in this cart.' : 'You do not have available OMG Credit.';
    }

    function renderState() {
        const current = state.value;
        const notice = find('[data-partner-notice]');
        notice.textContent = inactive[current] || (current === 'new' ? 'Welcome to the partner program. Share your referral link to start earning credit.' : '');
        notice.hidden = !notice.textContent;
        find('[data-partner-content]').hidden = !!inactive[current];
        root.querySelectorAll('[data-acc-tab]').forEach((tab) => {
            tab.disabled = !!inactive[current] && !['overview', 'rules'].includes(tab.dataset.accTab);
        });
        if (inactive[current] && !find('[data-acc-tab="rules"]').classList.contains('is-active')) {
            find('[data-acc-tab="overview"]').click();
        }
        root.querySelectorAll('[data-credit]').forEach((field) => {
            field.textContent = money(current === 'active' ? totals[field.dataset.credit] : 0);
        });
        find('[data-partner-expiry]').hidden = current !== 'active';
        useCredit.checked = false;
        renderOrders();
        renderHistory();
        renderChart();
        renderCheckout();
    }

    state.addEventListener('change', renderState);
    orderStatus.addEventListener('change', renderOrders);
    orderPeriod.addEventListener('change', renderOrders);
    operation.addEventListener('change', renderHistory);
    promo.addEventListener('change', renderCheckout);
    useCredit.addEventListener('change', renderCheckout);
    const feedback = find('[data-partner-feedback]');
    let feedbackTimer;
    root.querySelectorAll('[data-partner-copy]').forEach((button) => {
        button.addEventListener('click', async () => {
            const value = button.dataset.partnerCopy === 'code' ? code : link;
            try {
                await navigator.clipboard.writeText(value);
                feedback.textContent = button.dataset.partnerCopy === 'code' ? 'Promo code copied.' : 'Referral link copied.';
            } catch {
                feedback.textContent = `Copy manually: ${value}`;
            }
            feedback.hidden = false;
            clearTimeout(feedbackTimer);
            feedbackTimer = setTimeout(() => { feedback.hidden = true; }, 7000);
        });
    });
    renderState();
})();
