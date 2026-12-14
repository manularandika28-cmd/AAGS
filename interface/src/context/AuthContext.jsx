
import React, {
    createContext,
    useContext,
    useEffect,
    useState,
} from 'react';

const AuthContext = createContext(null);

const API_BASE = 'http://localhost:3000/api/auth';

const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [accessToken, setAccessToken] = useState(null);
    const [loading, setLoading] = useState(true);

    /*
    |--------------------------------------------------------------------------
    | Restore existing session on page load
    |--------------------------------------------------------------------------
    */
    useEffect(() => {
        const storedSession = sessionStorage.getItem('authSession');

        if (!storedSession) {
            setLoading(false);
            return;
        }

        try {
            const session = JSON.parse(storedSession);

            if (session.user && session.accessToken) {
                setUser(session.user);
                setAccessToken(session.accessToken);
            } else {
                sessionStorage.removeItem('authSession');
            }
        } catch (error) {
            console.error('Invalid session:', error);
            sessionStorage.removeItem('authSession');
        }

        setLoading(false);
    }, []);

    /*
    |--------------------------------------------------------------------------
    | Update authenticated user
    |--------------------------------------------------------------------------
    | Keeps React state and sessionStorage synchronized.
    | Accepts either an object of updates or an updater function.
    */
    const updateUser = (updates) => {
        if (!user) return;

        const changes =
            typeof updates === 'function'
                ? updates(user)
                : updates;

        if (!changes || typeof changes !== 'object') return;

        // Normalize the backend's user_id field if supplied.
        const normalizedChanges = { ...changes };

        if (normalizedChanges.user_id !== undefined) {
            normalizedChanges.userId = normalizedChanges.user_id;
            delete normalizedChanges.user_id;
        }

        const updatedUser = {
            ...user,
            ...normalizedChanges,
        };

        setUser(updatedUser);

        try {
            const storedSession = sessionStorage.getItem('authSession');

            if (storedSession) {
                const session = JSON.parse(storedSession);

                sessionStorage.setItem(
                    'authSession',
                    JSON.stringify({
                        ...session,
                        user: updatedUser,
                    })
                );
            }
        } catch (error) {
            console.error('Failed to update stored user:', error);
        }
    };

    /*
    |--------------------------------------------------------------------------
    | REFRESH ACCESS TOKEN
    |--------------------------------------------------------------------------
    */
    const refreshAccessToken = async () => {
        try {
            const response = await fetch(`${API_BASE}/refresh`, {
                method: 'POST',
                credentials: 'include',
            });

            if (!response.ok) {
                throw new Error('Failed to refresh access token');
            }

            const data = await response.json();

            if (!data.accessToken) {
                throw new Error('Refresh response did not contain an access token');
            }

            const storedSession = sessionStorage.getItem('authSession');
            const session = storedSession
                ? JSON.parse(storedSession)
                : {};

            const updatedUser = data.user
                ? {
                    ...session.user,
                    ...data.user,
                }
                : session.user;

            const updatedSession = {
                ...session,
                user: updatedUser,
                accessToken: data.accessToken,
            };

            sessionStorage.setItem(
                'authSession',
                JSON.stringify(updatedSession)
            );

            setAccessToken(data.accessToken);

            if (updatedUser) {
                setUser(updatedUser);
            }

            return data.accessToken;

        } catch (error) {
            console.error('Token refresh failed:', error);

            sessionStorage.removeItem('authSession');
            setUser(null);
            setAccessToken(null);

            return null;
        }
    };

    /*
    |--------------------------------------------------------------------------
    | AUTOMATIC TOKEN REFRESH
    |--------------------------------------------------------------------------
    */
    useEffect(() => {
        if (!accessToken) return;

        const refreshInterval = setInterval(() => {
            refreshAccessToken();
        }, 10 * 60 * 1000);

        return () => clearInterval(refreshInterval);
    }, [accessToken]);

    /*
    |--------------------------------------------------------------------------
    | REGISTER
    |--------------------------------------------------------------------------
    */
    const registerUser = async (formData) => {
        const response = await fetch(`${API_BASE}/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify(formData),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Registration failed');
        }

        // Registration does not create a logged-in session.
        return data;
    };

    /*
    |--------------------------------------------------------------------------
    | LOGIN
    |--------------------------------------------------------------------------
    */
    const loginUser = async (email, password, role) => {
        const response = await fetch(`${API_BASE}/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
                email,
                password,
                role,
            }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Login failed');
        }

        if (!data.user || !data.accessToken) {
            throw new Error('Invalid login response');
        }

        sessionStorage.setItem(
            'authSession',
            JSON.stringify({
                user: data.user,
                accessToken: data.accessToken,
            })
        );

        setUser(data.user);
        setAccessToken(data.accessToken);

        return data.user;
    };

    /*
    |--------------------------------------------------------------------------
    | LOGOUT
    |--------------------------------------------------------------------------
    */
    const logout = async () => {
        try {
            await fetch(`${API_BASE}/logout`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                credentials: 'include',
                body: JSON.stringify({
                    userId: user?.userId,
                    name: user?.name,
                    role: user?.role,
                }),
            });
        } catch (error) {
            console.error('Logout request failed:', error);
        }

        sessionStorage.removeItem('authSession');

        setUser(null);
        setAccessToken(null);
    };

    /*
    |--------------------------------------------------------------------------
    | AUTH CONTEXT
    |--------------------------------------------------------------------------
    */
    return (
        <AuthContext.Provider
            value={{
                user,
                accessToken,
                loading,

                loginUser,
                logout,
                registerUser,
                refreshAccessToken,
                updateUser,

                isAuthenticated: !!user,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

/*
|--------------------------------------------------------------------------
| CUSTOM AUTH HOOK
|--------------------------------------------------------------------------
*/
export const useAuth = () => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error(
            'useAuth must be used within an AuthProvider'
        );
    }

    return context;
};

export { AuthProvider };
