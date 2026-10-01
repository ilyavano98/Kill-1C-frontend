import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../api/api';

// --- Дефолтная конфигурация (полный скелет) ---
export const DEFAULT_CONFIG = {
    preferences: {
        theme: {
            primaryColor: '#2563eb',
            sidebarColor: '#0f172a',
        },
        tables: {
            appointments: {
                visibleColumns: ['dateTime', 'clientId', 'carId', 'serviceId', 'employeeId', 'status', 'resourceId', 'price'],
                columnAliases: {},
            },
            carWashes: {
                visibleColumns: ['name', 'address', 'type', 'parentId', 'isActive'],
                columnAliases: {},
            },
            clients: {
                visibleColumns: ['name', 'phone', 'email', 'preferences'],
                columnAliases: {},
            },
            dashBoard: {
                visibleColumns: [],
                columnAliases: {},
            },
            employees: {
                visibleColumns: ['name', 'phone', 'role'],
                columnAliases: {},
            },
            loadDashboard: {
                visibleColumns: [],
                columnAliases: {},
            },
            services: {
                visibleColumns: ['name', 'type', 'price'],
                columnAliases: {},
            },
            shifts: {
                visibleColumns: ['employee', 'start', 'end', 'carsCount'],
                columnAliases: {},
            },
            washBays: {
                visibleColumns: ['name', 'organizationUnitId', 'type', 'isActive'],
                columnAliases: {},
            },
        },
        labels: {
            dashboardTitle: 'Панель управления',
            appointmentsTab: 'Визиты',
        },
        navigation: [
            { id: '/', label: 'Дашборд', icon: 'bi-speedometer2', enabled: true },
            { id: '/clients', label: 'Клиенты', icon: 'bi-people', enabled: true },
            { id: '/cars', label: 'Автомобили', icon: 'bi-car-front', enabled: true },
            { id: '/customer-objects', label: 'Объекты клиента', icon: 'bi-boxes', enabled: true },
            { id: '/object-types', label: 'Типы объектов', icon: 'bi-diagram-3', enabled: true },
            { id: '/industry-templates', label: 'Каталог шаблонов', icon: 'bi-grid-1x2', enabled: true },
            { id: '/services', label: 'Услуги', icon: 'bi-tools', enabled: true },
            { id: '/employees', label: 'Сотрудники', icon: 'bi-person-badge', enabled: true },
            { id: '/appointments', label: 'Визиты', icon: 'bi-calendar-check', enabled: true },

            // Группа "Склад"
            { id: 'group-warehouse', label: 'Склад', icon: 'bi-box-seam', enabled: true, group: true },
            { id: '/receipts', label: 'Поступление товаров', icon: 'bi-arrow-down-circle', enabled: true, group: 'Склад' },
            { id: '/disposals', label: 'Списание товаров', icon: 'bi-arrow-up-circle', enabled: true, group: 'Склад' },
            { id: '/transfers', label: 'Перемещение товаров', icon: 'bi-arrow-left-right', enabled: true, group: 'Склад' },
            { id: '/inventory', label: 'Инвентаризация', icon: 'bi-clipboard-check', enabled: true, group: 'Склад' },
            { id: '/warehouse-items', label: 'Товары', icon: 'bi-box', enabled: true, group: 'Склад' },
            { id: '/counterparties', label: 'Контрагенты', icon: 'bi-building', enabled: true, group: 'Склад' },
            { id: '/warehouses', label: 'Склады', icon: 'bi-warehouse', enabled: true, group: 'Склад' },
            { id: '/lots', label: 'Партии', icon: 'bi-upc-scan', enabled: true, group: 'Склад' },
            { id: '/units', label: 'Единицы измерения', icon: 'bi-rulers', enabled: true, group: 'Склад' },
            { id: '/unit-types', label: 'Типы единиц', icon: 'bi-rulers', enabled: true, group: 'Склад' },
            { id: '/pricing', label: 'Ценообразование', icon: 'bi-tag', enabled: true, group: 'Склад' },
            { id: '/disposal-reasons', label: 'Причины списания', icon: 'bi-exclamation-triangle', enabled: true, group: 'Склад' },

            // ========== НОВАЯ ГРУППА "ЗАКУПКИ" ==========
            // <-- ДОБАВЛЕНО ДЛЯ ЗАКУПОК
            { id: 'group-purchasing', label: 'Закупки', icon: 'bi-cart', enabled: true, group: true },
            { id: '/purchasing/suppliers', label: 'Поставщики', icon: 'bi-building', enabled: true, group: 'Закупки' },
            { id: '/purchasing/supplier-items', label: 'Условия поставки', icon: 'bi-list-check', enabled: true, group: 'Закупки' },
            { id: '/purchasing/prices', label: 'История цен', icon: 'bi-currency-exchange', enabled: true, group: 'Закупки' },
            { id: '/purchasing/replenishment-policies', label: 'Политики пополнения', icon: 'bi-arrow-repeat', enabled: true, group: 'Закупки' },
            { id: '/purchasing/planning', label: 'Планирование', icon: 'bi-cpu', enabled: true, group: 'Закупки' },
            { id: '/purchasing/requisitions', label: 'Заявки на закупку', icon: 'bi-file-earmark-plus', enabled: true, group: 'Закупки' },
            { id: '/purchasing/orders', label: 'Заказы поставщикам', icon: 'bi-cart-check', enabled: true, group: 'Закупки' },
            { id: '/purchasing/receipts', label: 'Приёмки', icon: 'bi-box-arrow-in-down', enabled: true, group: 'Закупки' },
            { id: '/purchasing/discrepancies', label: 'Расхождения', icon: 'bi-exclamation-triangle', enabled: true, group: 'Закупки' },

            { id: '/schedule', label: 'Расписание', icon: 'bi-calendar-week', enabled: true },


            { id: '/shifts', label: 'Смены', icon: 'bi-clock', enabled: true },
            { id: '/carwashes', label: 'Организации', icon: 'bi-building', enabled: true },
            { id: '/washbays', label: 'Ресурсы', icon: 'bi-geo-alt', enabled: true },
            // { id: '/load-dashboard', label: 'Загрузка моек', icon: 'bi-calendar-week', enabled: true },
            { id: '/calendar', label: 'Календарь', icon: 'bi-calendar3', enabled: true },
            { id: '/settings', label: 'Настройки', icon: 'bi-gear', enabled: true },
        ],
    },

    // Терминология UI — формат artifact'а `terminology` из industry-templates
    // ({ key: { singular, plural, createTitle?, editTitle? } }). Значения по умолчанию —
    // универсальные (платформенные); при установке отраслевого шаблона переопределяются
    // (напр. «Автомойка»/«Автомойки», «Пациент»/«Приём»). createTitle/editTitle — заголовки
    // модалок создания/редактирования (род слова зависит от терминологии).
    terminology: {
        client: { singular: 'Клиент', plural: 'Клиенты', createTitle: 'Новый клиент', editTitle: 'Редактирование клиента' },
        customerObject: { singular: 'Автомобиль', plural: 'Автомобили', createTitle: 'Новый автомобиль', editTitle: 'Редактирование автомобиля' },
        service: { singular: 'Услуга', plural: 'Услуги', createTitle: 'Новая услуга', editTitle: 'Редактирование услуги' },
        employee: { singular: 'Сотрудник', plural: 'Сотрудники', createTitle: 'Новый сотрудник', editTitle: 'Редактирование сотрудника' },
        visit: { singular: 'Визит', plural: 'Визиты', createTitle: 'Новый визит', editTitle: 'Редактирование визита' },
        organization: { singular: 'Организация', plural: 'Организации', createTitle: 'Новая организация', editTitle: 'Редактирование организации' },
        resource: { singular: 'Ресурс', plural: 'Ресурсы', createTitle: 'Новый ресурс', editTitle: 'Редактирование ресурса' },
    },

    // Включение модулей — формат artifact'а `features` из industry-templates.
    // Управляет видимостью пунктов меню (см. NAV_FEATURES в Layout.jsx).
    features: {
        crm: true,
        calendar: true,
        schedule: true,
        shifts: true,
        inventory: true,
        purchasing: true,
        pricing: true,
        counterparties: true,
        analytics: true,
    },
};

// --- Вспомогательные функции ---
function computeDelta(oldFull, newFull) {
    const delta = {};
    const traverse = (newObj, oldObj, path = '') => {
        for (const key in newObj) {
            if (!Object.prototype.hasOwnProperty.call(newObj, key)) continue;
            const newVal = newObj[key];
            const oldVal = oldObj?.[key];
            const currentPath = path ? `${path}.${key}` : key;
            if (typeof newVal === 'object' && newVal !== null && !Array.isArray(newVal)) {
                traverse(newVal, oldVal, currentPath);
            } else if (JSON.stringify(newVal) !== JSON.stringify(oldVal)) {
                delta[currentPath] = newVal;
            }
        }
    };
    traverse(newFull, oldFull);
    return delta;
}

function mergeDeep(target, source) {
    const result = { ...target };
    for (const key in source) {
        if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
            result[key] = mergeDeep(target[key] || {}, source[key]);
        } else {
            result[key] = source[key];
        }
    }
    return result;
}

// --- Миграция сохранённых prefs таблиц (после Фазы 3: переименование ключей колонок) ---
// Применяется к конфигу, приходящему с бэка (loadConfig), чтобы старые prefs с ключами
// washBayId/carWashId не прятали переименованные колонки («Ресурс», «Организация»).
// Дефолтному конфигу не вредит (старых ключей там нет); функция чистая — не мутирует вход.
const COLUMN_KEY_MIGRATIONS = {
    appointments: { washBayId: 'resourceId' },
    washbays: { carWashId: 'organizationUnitId' },
};

function migrateTablePrefs(config) {
    const tables = config?.preferences?.tables;
    if (!tables) return config;
    let changed = false;
    const newTables = { ...tables };
    for (const [table, mapping] of Object.entries(COLUMN_KEY_MIGRATIONS)) {
        const prefs = tables[table];
        if (!prefs) continue;
        let newPrefs = null;
        if (Array.isArray(prefs.visibleColumns)) {
            const mapped = prefs.visibleColumns.map((k) => mapping[k] || k);
            const deduped = mapped.filter((k, i) => mapped.indexOf(k) === i);
            if (deduped.join('\u0000') !== prefs.visibleColumns.join('\u0000')) {
                newPrefs = { ...prefs, visibleColumns: deduped };
            }
        }
        if (prefs.columnAliases && typeof prefs.columnAliases === 'object') {
            const aliases = { ...prefs.columnAliases };
            let aliasChanged = false;
            for (const [oldKey, newKey] of Object.entries(mapping)) {
                if (oldKey in aliases && !(newKey in aliases)) {
                    aliases[newKey] = aliases[oldKey];
                    delete aliases[oldKey];
                    aliasChanged = true;
                }
            }
            if (aliasChanged) newPrefs = { ...(newPrefs || prefs), columnAliases: aliases };
        }
        if (newPrefs) {
            newTables[table] = newPrefs;
            changed = true;
        }
    }
    if (!changed) return config;
    return { ...config, preferences: { ...config.preferences, tables: newTables } };
}

// --- Асинхронные загрузки конфигов и сохранения ---
export const loadConfig = createAsyncThunk(
    'config/load',
    async (_, { rejectWithValue }) => {
        try {
            const response = await api.get('/user/config');
            const data = response.data || {};
            // Глубокое слияние дефолта с данными от бэка, чтобы гарантировать наличие всех полей
            // return mergeDeep(DEFAULT_CONFIG, data);
            return DEFAULT_CONFIG;
        } catch (err) {
            if (err.response?.status === 404) {
                return DEFAULT_CONFIG;
            }
            return rejectWithValue(err.response?.data);
        }
    }
);

export const saveConfigs = createAsyncThunk(
    'config/save',
    async (draftConfig, { getState, rejectWithValue }) => {
        try {
            const oldConfig = getState().config.config;
            const delta = computeDelta(oldConfig, draftConfig);
            if (Object.keys(delta).length === 0) {
                return draftConfig; // ничего не менялось
            }
            await api.patch('/user/config', delta);
            return draftConfig;
        } catch (err) {
            return rejectWithValue(err.response?.data);
        }
    }
);

// --- Слайс ---
const configSlice = createSlice({
    name: 'config',
    initialState: {
        config: DEFAULT_CONFIG,
        draftConfig: DEFAULT_CONFIG,
        isEditing: false,
        loading: 'idle',
        error: null,
    },
    reducers: {
        startEditing(state) {
            state.isEditing = true;
            state.draftConfig = JSON.parse(JSON.stringify(state.config));
        },
        cancelEditing(state) {
            state.isEditing = false;
            state.draftConfig = JSON.parse(JSON.stringify(state.config));
            state.error = null;
        },
        updateDraft(state, action) {
            state.draftConfig = mergeDeep(state.draftConfig, action.payload);
        },
        resetToDefault(state) {
            state.config = DEFAULT_CONFIG;
            state.draftConfig = DEFAULT_CONFIG;
            state.isEditing = false;
        },
        localSave(state) {
            state.config = JSON.parse(JSON.stringify(state.draftConfig));
            state.isEditing = false;
        },
    },
    extraReducers: (builder) => {
        builder
            .addCase(loadConfig.pending, (state) => {
                state.loading = 'loading';
            })
            .addCase(loadConfig.fulfilled, (state, action) => {
                state.loading = 'succeeded';
                const migrated = migrateTablePrefs(action.payload);
                state.config = migrated;
                state.draftConfig = migrated;
                state.isEditing = false;
                state.error = null;
            })
            .addCase(loadConfig.rejected, (state, action) => {
                state.loading = 'failed';
                state.error = action.payload;
            })
            .addCase(saveConfigs.pending, (state) => {
                state.loading = 'loading';
            })
            .addCase(saveConfigs.fulfilled, (state, action) => {
                state.loading = 'succeeded';
                state.config = action.payload;
                state.draftConfig = action.payload;
                state.isEditing = false;
                state.error = null;
            })
            .addCase(saveConfigs.rejected, (state, action) => {
                state.loading = 'failed';
                state.error = action.payload;
            });
    },
});

export const { startEditing, cancelEditing, updateDraft, resetToDefault, localSave } = configSlice.actions;
export default configSlice.reducer;