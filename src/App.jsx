import React, { useState, useEffect, useCallback } from 'react';
import './App.scss';

const API_BASE_URL = 'http://localhost:3000/api';

// --- Componente Principal ---
function App() {
    // Revisa si hay un token en el almacenamiento local al cargar
    const [token, setToken] = useState(() => localStorage.getItem('token') || null);

    const handleLoginSuccess = (newToken) => {
        localStorage.setItem('token', newToken);
        setToken(newToken);
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        setToken(null);
    };

    // Si no hay token, muestra la página de Login. Si hay, muestra el gestor.
    return (
        <div className="app-container">
            {!token ? (
                <LoginPage onLoginSuccess={handleLoginSuccess} />
            ) : (
                <DeviceManager token={token} onLogout={handleLogout} />
            )}
        </div>
    );
}

// --- Componente de la Página de Login ---
function LoginPage({ onLoginSuccess }) {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        try {
            const response = await fetch(`${API_BASE_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
            });
            if (!response.ok) throw new Error('Credenciales incorrectas');
            const data = await response.json();
            onLoginSuccess(data.accessToken);
        } catch (err) {
            setError(err.message || 'Error al iniciar sesión');
        }
    };

    return (
        <div className="login-container">
            <form onSubmit={handleSubmit}>
                <h2>Iniciar Sesión</h2>
                <p>Acceso de administrador</p>
                <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Usuario (admin)"
                    required
                />
                <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Contraseña (password123)"
                    required
                />
                <button type="submit">Acceder</button>
                {error && <p className="error-message">{error}</p>}
            </form>
        </div>
    );
}

// --- Componente del Gestor de Dispositivos (tu antigua App) ---
function DeviceManager({ token, onLogout }) {
    const [devices, setDevices] = useState([]);
    const [currentDevice, setCurrentDevice] = useState(null);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState({ text: '', type: '' });

    const showMessage = (text, type = 'success') => {
        setMessage({ text, type });
        setTimeout(() => setMessage({ text: '', type: '' }), 3000);
    };
    
    // Función centralizada para hacer peticiones a la API con el token
    const fetchAPI = useCallback(async (endpoint, options = {}) => {
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
            ...options.headers,
        };
        const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });

        if (response.status === 401 || response.status === 403) {
            onLogout(); // Si el token es inválido, cierra sesión
            throw new Error('Sesión inválida o expirada.');
        }
        if (!response.ok) throw new Error('Error en la respuesta del servidor');
        if (response.status === 204) return null; // Para respuestas sin contenido como DELETE
        return response.json();
    }, [token, onLogout]);


    const fetchDevices = useCallback(async () => {
        setLoading(true);
        try {
            const data = await fetchAPI('/dispositivos');
            setDevices(data);
        } catch (error) {
            showMessage(error.message, 'error');
        } finally {
            setLoading(false);
        }
    }, [fetchAPI]);

    useEffect(() => {
        fetchDevices();
    }, [fetchDevices]);

    const handleEdit = (device) => {
        setCurrentDevice(device);
        window.scrollTo(0, 0);
    };

    const handleDelete = async (id) => {
        if (!window.confirm('¿Estás seguro de que quieres eliminar este dispositivo?')) return;
        try {
            await fetchAPI(`/dispositivos/${id}`, { method: 'DELETE' });
            showMessage('Dispositivo eliminado con éxito.');
            fetchDevices();
        } catch (error) {
            showMessage(error.message, 'error');
        }
    };

    const handleFormSubmit = async (deviceData) => {
        const isUpdating = !!deviceData.id;
        const endpoint = isUpdating ? `/dispositivos/${deviceData.id}` : '/dispositivos';
        const method = isUpdating ? 'PUT' : 'POST';

        try {
            await fetchAPI(endpoint, {
                method,
                body: JSON.stringify(deviceData),
            });
            showMessage(`Dispositivo ${isUpdating ? 'actualizado' : 'creado'} con éxito.`);
            setCurrentDevice(null);
            fetchDevices();
        } catch (error) {
             showMessage(error.message, 'error');
        }
    };

    return (
        <>
            <header>
                <h1>Gestión de Dispositivos</h1>
                <button onClick={onLogout} className="logout-button">Cerrar Sesión</button>
            </header>
            
            <main>
                {message.text && <div className={`message ${message.type}`}>{message.text}</div>}
                <DeviceForm 
                    key={currentDevice ? currentDevice.id : 'new'} 
                    deviceToEdit={currentDevice} 
                    onSubmit={handleFormSubmit}
                    onCancel={() => setCurrentDevice(null)}
                />
                <div className="device-list-container">
                    <h2>Listado de Dispositivos</h2>
                    {loading ? <p>Cargando...</p> : <DeviceList devices={devices} onEdit={handleEdit} onDelete={handleDelete} />}
                </div>
            </main>
        </>
    );
}


// --- Componentes que no cambian (Formulario y Lista) ---
const DeviceForm = ({ deviceToEdit, onSubmit, onCancel }) => {
    const isUpdating = !!deviceToEdit;
    const initialFormData = { tipo_dispositivo: '', marca: '', modelo: '', numero_serie: '', empleado_asignado: '', fecha_asignacion: '', estado: 'En almacén' };
    const [formData, setFormData] = useState(isUpdating ? deviceToEdit : initialFormData);

    useEffect(() => {
        if(isUpdating) {
            const formattedDevice = { ...deviceToEdit, fecha_asignacion: deviceToEdit.fecha_asignacion ? new Date(deviceToEdit.fecha_asignacion).toISOString().split('T')[0] : '' };
            setFormData(formattedDevice);
        } else {
            setFormData(initialFormData);
        }
    }, [deviceToEdit, isUpdating]);

    const handleChange = (e) => setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit(formData);
    };

    return (
        <div className="form-container">
             <h2>{isUpdating ? 'Editar Dispositivo' : 'Agregar Nuevo Dispositivo'}</h2>
            <form onSubmit={handleSubmit}>
                <input type="text" name="tipo_dispositivo" value={formData.tipo_dispositivo} onChange={handleChange} placeholder="Tipo de Dispositivo" required />
                <input type="text" name="marca" value={formData.marca} onChange={handleChange} placeholder="Marca" required />
                <input type="text" name="modelo" value={formData.modelo} onChange={handleChange} placeholder="Modelo" required />
                <input type="text" name="numero_serie" value={formData.numero_serie} onChange={handleChange} placeholder="Número de Serie" required />
                <input type="text" name="empleado_asignado" value={formData.empleado_asignado || ''} onChange={handleChange} placeholder="Empleado Asignado" />
                <input type="date" name="fecha_asignacion" value={formData.fecha_asignacion || ''} onChange={handleChange} />
                <select name="estado" value={formData.estado} onChange={handleChange}>
                    <option>En almacén</option>
                    <option>En uso</option>
                    <option>En reparación</option>
                    <option>De baja</option>
                </select>
                <div className="form-actions">
                    {isUpdating && <button type="button" onClick={onCancel} className="cancel">Cancelar</button>}
                    <button type="submit">{isUpdating ? 'Actualizar' : 'Guardar'}</button>
                </div>
            </form>
        </div>
    )
};

const DeviceList = ({ devices, onEdit, onDelete }) => {
    if (devices.length === 0) return <p>No hay dispositivos registrados.</p>;
    const getStatusClass = (status) => status.toLowerCase().replace(' ', '-');
    return (
        <div className="table-wrapper">
            <table>
                <thead>
                    <tr>
                        <th>Tipo</th>
                        <th>Marca/Modelo</th>
                        <th>Nº Serie</th>
                        <th>Asignado a</th>
                        <th>Estado</th>
                        <th>Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    {devices.map(device => (
                        <tr key={device.id}>
                            <td>{device.tipo_dispositivo}</td>
                            <td>{`${device.marca} ${device.modelo}`}</td>
                            <td>{device.numero_serie}</td>
                            <td>{device.empleado_asignado || 'N/A'}</td>
                            <td><span className={`status ${getStatusClass(device.estado)}`}>{device.estado}</span></td>
                            <td className="actions">
                                <button onClick={() => onEdit(device)} className="edit">Editar</button>
                                <button onClick={() => onDelete(device.id)} className="delete">Eliminar</button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
};

export default App;
