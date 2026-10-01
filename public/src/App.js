import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard/Dashboard';
import Clients from './pages/Clients';
import Cars from './pages/Cars';
import CustomerObjects from './pages/CustomerObjects';
import ObjectTypes from './pages/ObjectTypes';
import IndustryTemplates from './pages/IndustryTemplates';
import Services from './pages/Services';
import Employees from './pages/Employees';
import Appointments from './pages/Appointments';
import Shifts from './pages/Shifts';
import CarWashes from './pages/CarWashes';
import WashBays from './pages/WashBays';
import LoadDashboard from './pages/LoadDashboard';
import {Provider} from "react-redux";
import { configureStore } from '@reduxjs/toolkit';
import configReducer from './features/config/configSlice'; // ваш слайс
import { NotificationProvider } from './components/NotificationProvider';
import Settings from "./pages/Settings";
import WidgetEditor from "./pages/WidgetEditor";
import AdminRoute from "./components/AdminRoute";
import CalendarPage from "./pages/Calendar/CalendarPage";
import AppInitializer from "./context/AppInitializer";
import NavigationEditor from "./components/NavigatorEditor/NavigationEditor";
import Receipts from "./pages/Receipt/Receipts";
import Disposals from "./pages/Disposals/Disposals";
import Transfers from "./pages/Transfers/Transfers";
import Inventory from "./pages/Inventory/Inventory";
import Items from "./pages/Items/Items";
import Locations from "./pages/Locations/Locations";
import Units from "./pages/Units/Units";
import './chartSetup';
import Counterparties from "./pages/Counterparties/Counterparties";
import Pricing from "./pages/Pricing/Pricing";
import Suppliers from "./pages/Purchasing/Purchasing";
import DisposalReasons from "./pages/DisposalsReasons/DisposalsReasons";
import SchedulePage from "./pages/Schedule/SchedulePage";
import UnitTypes from "./pages/UnitTypes/UnitTypes";
import Lots from "./pages/Lots/Lots";
import SupplierItems from "./pages/Purchasing/SupplierItems";
import Prices from "./pages/Purchasing/Prices";
import ReplenishmentPolicies from "./pages/Purchasing/ReplenishmentPolicies";
import PlanningRun from "./pages/Purchasing/PlanningRun";
import Requisitions from "./pages/Purchasing/Requisitions";
import Orders from "./pages/Purchasing/Orders";
import PurchaseReceipts from "./pages/Purchasing/PurchaseReceipts";
import Discrepancies from "./pages/Purchasing/Discrepancies";

// Создаём store
const store = configureStore({
    reducer: {
        config: configReducer,
        // здесь могут быть другие редюсеры, если они есть
    },
});
function App() {
    return (
        <BrowserRouter>
            <Provider store={store}>
                <AppInitializer />
                <AuthProvider>
                    <NotificationProvider>
                        <Routes>
                            <Route path="/landing" element={<Landing />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />

                            <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                                <Route path="/" element={<Dashboard />} />
                                <Route path="/clients" element={<Clients />} />
                                <Route path="/cars" element={<Cars />} />
                                <Route path="/customer-objects" element={<CustomerObjects />} />
                                <Route path="/object-types" element={
                                    <AdminRoute>
                                        <ObjectTypes />
                                    </AdminRoute>
                                } />
                                <Route path="/industry-templates" element={<IndustryTemplates />} />
                                <Route path="/services" element={<Services />} />
                                <Route path="/employees" element={<Employees />} />
                                <Route path="/receipts" element={<Receipts />} />
                                <Route path="/appointments" element={<Appointments />} />
                                <Route path="/shifts" element={<Shifts />} />
                                <Route path="/transfers" element={<Transfers />} />
                                <Route path="/inventory" element={<Inventory />} />
                                <Route path="/warehouse-items" element={<Items />} />
                                <Route path="/carwashes" element={<CarWashes />} />
                                <Route path="/washbays" element={<WashBays />} />
                                <Route path="/load-dashboard" element={<LoadDashboard />} />
                                <Route path="/disposals" element={<Disposals />} />
                                <Route path="/disposal-reasons" element={<DisposalReasons />} />
                                <Route path="/warehouses" element={<Locations />} />
                                <Route path="/counterparties" element={<Counterparties />} />
                                <Route path="/pricing" element={<Pricing />} />
                                <Route path="/purchasing/suppliers" element={<Suppliers />} />
                                <Route path="/purchasing/supplier-items" element={<SupplierItems />} />
                                <Route path="/purchasing/prices" element={<Prices />} />
                                <Route path="/purchasing/replenishment-policies" element={<ReplenishmentPolicies />} />
                                <Route path="/purchasing/planning" element={<PlanningRun />} />
                                <Route path="/purchasing/requisitions" element={<Requisitions />} />
                                <Route path="/purchasing/orders" element={<Orders />} />
                                <Route path="/purchasing/receipts" element={<PurchaseReceipts />} />
                                <Route path="/purchasing/discrepancies" element={<Discrepancies />} />
                                <Route path="/schedule" element={<SchedulePage />} />
                                <Route path="/calendar" element={<CalendarPage />} />
                                <Route path="/units" element={<Units />} />
                                <Route path="/unit-types" element={<UnitTypes />} />
                                <Route path="/lots" element={<Lots />} />
                                <Route path="/settings" element={
                                    <AdminRoute>
                                        <Settings />
                                    </AdminRoute>
                                } />
                                <Route path="/settings/widgets" element={
                                    <AdminRoute>
                                        <WidgetEditor />
                                    </AdminRoute>
                                } />
                                <Route path="/settings/navigation" element={
                                    <AdminRoute>
                                        <NavigationEditor />
                                    </AdminRoute>
                                } />
                            </Route>

                            <Route path="*" element={<Navigate to="/landing" replace />} />
                        </Routes>
                    </NotificationProvider>
                </AuthProvider>
            </Provider>
        </BrowserRouter>
    );
}

export default App;