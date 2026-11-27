import React, { createContext, useState, useEffect } from 'react';
import axios from 'axios';

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [token, setToken] = useState(localStorage.getItem('token') || null);
    const [user, setUser] = useState(() => {
        const storedEmail = localStorage.getItem('userEmail');
        const storedId = localStorage.getItem('userId') || '';
        const storedRole = localStorage.getItem('userRole') || (storedEmail === 'admin@placement.edu' ? 'admin' : 'user');
        const storedName = localStorage.getItem('userName') || '';
        return storedEmail ? { id: storedId, _id: storedId, email: storedEmail, role: storedRole, username: storedName } : null;
    });

    useEffect(() => {
        if (token) {
            localStorage.setItem('token', token);
            axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
            const storedEmail = localStorage.getItem('userEmail');
            const storedId = localStorage.getItem('userId') || '';
            const storedRole = localStorage.getItem('userRole') || (storedEmail === 'admin@placement.edu' ? 'admin' : 'user');
            const storedName = localStorage.getItem('userName') || '';
            if (storedEmail) {
                setUser({ id: storedId, _id: storedId, email: storedEmail, role: storedRole, username: storedName });
                if (storedRole === 'admin') {
                    localStorage.setItem('placement_admin_token', token);
                    localStorage.setItem('placement_admin_user', JSON.stringify({ id: storedId, email: storedEmail, role: 'admin', name: storedName || 'Placement Authority' }));
                }
            }
        } else {
            localStorage.removeItem('token');
            localStorage.removeItem('userId');
            localStorage.removeItem('userEmail');
            localStorage.removeItem('userRole');
            localStorage.removeItem('userName');
            localStorage.removeItem('placement_admin_token');
            localStorage.removeItem('placement_admin_user');
            delete axios.defaults.headers.common['Authorization'];
            setUser(null);
        }
    }, [token]);

    const login = (jwtToken, email, role = 'user', username = '', userId = '') => {
        const effectiveRole = role === 'admin' || email.toLowerCase() === 'admin@placement.edu' ? 'admin' : 'user';
        const effectiveId = userId || email;
        setToken(jwtToken);
        localStorage.setItem('userId', effectiveId);
        localStorage.setItem('userEmail', email);
        localStorage.setItem('userRole', effectiveRole);
        localStorage.setItem('userName', username || '');

        if (effectiveRole === 'admin') {
            localStorage.setItem('placement_admin_token', jwtToken);
            localStorage.setItem('placement_admin_user', JSON.stringify({ id: effectiveId, email, role: 'admin', name: username || 'Placement Authority' }));
        } else {
            localStorage.removeItem('placement_admin_token');
            localStorage.removeItem('placement_admin_user');
        }

        setUser({ id: effectiveId, _id: effectiveId, email, role: effectiveRole, username: username || '' });
    };

    const logout = () => {
        setToken(null);
        setUser(null);
    };

    return (
        <AuthContext.Provider value={{ user, token, login, logout, isAdmin: user?.role === 'admin' }}>
            {children}
        </AuthContext.Provider>
    );
};
