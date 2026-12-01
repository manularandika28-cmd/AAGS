
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Sidenavbar from '../../components/Sidenavbar';
import Topnavbar from '../../components/Topnavbar';
import {
  Users,
  UserCheck,
  FileText,
  CalendarDays,
  Shield,
  ShieldCheck,
  Lock,
  Save,
  RotateCcw,
  Check,
  X,
  AlertTriangle,
  ChevronDown,
} from 'lucide-react';

const API_BASE = 'http://localhost:3000/api/admin';

const moduleIcons = {
  'Attendance Records': UserCheck,
  'Medical Submissions': FileText,
  'Meeting Scheduler': CalendarDays,
  'User Management': Users
};

const RoleSettings = () => {
  const [roleDropdownOpen, setRoleDropdownOpen] = useState(false);
  const [roles, setRoles] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedRole, setSelectedRole] = useState(null);

  const [permissions, setPermissions] = useState([]);
  const [originalPermissions, setOriginalPermissions] = useState([]);

  const [loadingRoles, setLoadingRoles] = useState(true);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [saving, setSaving] = useState(false);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Custom dropdown references and position
  const roleButtonRef = useRef(null);
  const rolePopupRef = useRef(null);

  const [roleDropdownPosition, setRoleDropdownPosition] = useState({
    top: 0,
    left: 0,
    width: 0
  });

  const openRoleDropdown = () => {
    if (!roleButtonRef.current) return;

    const rect = roleButtonRef.current.getBoundingClientRect();

    setRoleDropdownPosition({
      top: rect.bottom + 8,
      left: rect.left,
      width: rect.width
    });

    setRoleDropdownOpen((current) => !current);
  };

  const fetchRoles = async () => {
    try {
      setLoadingRoles(true);
      setError('');

      const response = await fetch(`${API_BASE}/roles`, {
        credentials: 'include'
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Failed to fetch roles'
        );
      }

      setRoles(data);

      if (data.length > 0) {
        setSelectedRoleId(String(data[0].role_id));
      }
    } catch (err) {
      console.error('Fetch roles error:', err);
      setError(err.message);
    } finally {
      setLoadingRoles(false);
    }
  };

  const fetchPermissions = async (roleId) => {
    if (!roleId) return;

    try {
      setLoadingPermissions(true);
      setError('');
      setMessage('');

      const response = await fetch(
        `${API_BASE}/roles/${roleId}/permissions`,
        {
          credentials: 'include'
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Failed to fetch permissions'
        );
      }

      const formattedPermissions = data.permissions.map((permission) => ({
        ...permission,
        module: permission.module_name,
        icon: moduleIcons[permission.module_name] || Shield
      }));

      setPermissions(formattedPermissions);

      setOriginalPermissions(
        JSON.parse(JSON.stringify(formattedPermissions))
      );
    } catch (err) {
      console.error('Fetch permissions error:', err);
      setPermissions([]);
      setOriginalPermissions([]);
      setError(err.message);
    } finally {
      setLoadingPermissions(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  useEffect(() => {
    if (!selectedRoleId) return;

    const role = roles.find(
      (item) => String(item.role_id) === String(selectedRoleId)
    );

    setSelectedRole(role || null);

    fetchPermissions(selectedRoleId);
  }, [selectedRoleId, roles]);

  // Dropdown outside-click, Escape, resize and scroll handling
  useEffect(() => {
    if (!roleDropdownOpen) return;

    const handleOutsideClick = (event) => {
      if (
        roleButtonRef.current?.contains(event.target) ||
        rolePopupRef.current?.contains(event.target)
      ) {
        return;
      }

      setRoleDropdownOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setRoleDropdownOpen(false);
      }
    };

    const handlePositionUpdate = () => {
      if (!roleButtonRef.current) return;

      const rect = roleButtonRef.current.getBoundingClientRect();

      setRoleDropdownPosition({
        top: rect.bottom + 8,
        left: rect.left,
        width: rect.width
      });
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handlePositionUpdate);
    window.addEventListener('scroll', handlePositionUpdate, true);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handlePositionUpdate);
      window.removeEventListener('scroll', handlePositionUpdate, true);
    };
  }, [roleDropdownOpen]);

  const isProtectedRole = selectedRole?.role_name === 'Admin';

  const togglePermission = (moduleId, permissionName) => {
    if (isProtectedRole) return;

    setPermissions((currentPermissions) =>
      currentPermissions.map((permission) => {
        if (permission.module_id !== moduleId) {
          return permission;
        }

        return {
          ...permission,
          [permissionName]: !permission[permissionName]
        };
      })
    );

    setMessage('');
    setError('');
  };

  const handleReset = () => {
    setPermissions(
      JSON.parse(JSON.stringify(originalPermissions))
    );

    setMessage('');
    setError('');
  };

  const handleSave = async () => {
    if (!selectedRoleId || isProtectedRole) return;

    try {
      setSaving(true);
      setError('');
      setMessage('');

      const response = await fetch(
        `${API_BASE}/roles/${selectedRoleId}/permissions`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({
            permissions: permissions.map((permission) => ({
              module_id: permission.module_id,
              can_view: permission.can_view,
              can_create: permission.can_create,
              can_delete: permission.can_delete,
              can_approve: permission.can_approve
            }))
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || data.message || 'Failed to save permissions'
        );
      }

      setOriginalPermissions(
        JSON.parse(JSON.stringify(permissions))
      );

      setMessage('Permissions saved successfully.');

      setTimeout(() => {
        setMessage('');
      }, 3000);
    } catch (err) {
      console.error('Save permissions error:', err);
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const getPermissionValue = (permission, key) => {
    return Boolean(permission[key]);
  };

  return (
    <div className="flex min-h-screen text-[var(--text-primary)] font-sans antialiased">

      <Sidenavbar />

      <div className="flex-1 flex flex-col min-w-0 min-h-screen">

        <Topnavbar />

        <main className="page-container admin-page max-w-[1500px] mx-auto w-full space-y-6 flex-1">

          {/* PAGE HEADER */}

          <div>
            <h1 className="text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
              Role Settings
            </h1>

            <p className="text-sm text-[var(--text-secondary)] mt-1 font-medium">
              Manage role-based permissions and access control.
            </p>
          </div>

          {/* MESSAGES */}

          {message && (
            <div className="flex items-center gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-emerald-600 dark:text-emerald-400">

              <CheckCircleIcon />

              <span className="text-sm font-semibold">
                {message}
              </span>

            </div>
          )}

          {error && (
            <div className="flex items-center gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-rose-600 dark:text-rose-400">

              <AlertTriangle className="w-5 h-5 shrink-0" />

              <span className="text-sm font-semibold">
                {error}
              </span>

            </div>
          )}

          {/* MAIN LAYOUT */}

          <div className="grid grid-cols-1 xl:grid-cols-[340px_minmax(0,1fr)] gap-6 items-start">

            {/* LEFT COLUMN */}

            <div className="space-y-6">

              {/* SELECT ROLE */}

              <section className="panel rounded-2xl p-4">

                <div className="flex items-center gap-3 mb-6">

                  <div className="p-2.5 rounded-xl bg-[#071B38] text-white">
                    <ShieldCheck className="w-5 h-5" />
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      Select Role
                    </h2>

                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Choose a role to manage.
                    </p>
                  </div>

                </div>

                {/* CUSTOM ROLE DROPDOWN */}

                <div className="relative w-full">

                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                    System Role
                  </label>

                  <button
                    ref={roleButtonRef}
                    type="button"
                    disabled={loadingRoles}
                    onClick={openRoleDropdown}
                    aria-expanded={roleDropdownOpen}
                    aria-haspopup="listbox"
                    className="w-full flex items-center justify-between rounded-[18px] border border-[var(--border-color)] bg-[var(--surface-primary)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)] outline-none transition-all duration-200 hover:border-blue-500/50 focus:border-[#071B38] focus:ring-2 focus:ring-[#071B38]/10 disabled:opacity-50"
                  >

                    <span>
                      {loadingRoles
                        ? 'Loading roles...'
                        : roles.find(
                            (role) =>
                              String(role.role_id) === String(selectedRoleId)
                          )?.role_name || 'Select Role'}
                    </span>

                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${
                        roleDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />

                  </button>

                  {/* PORTAL POPUP */}

                  {roleDropdownOpen &&
                    !loadingRoles &&
                    createPortal(
                      <div
                        ref={rolePopupRef}
                        role="listbox"
                        style={{
                          position: 'fixed',
                          top: roleDropdownPosition.top,
                          left: roleDropdownPosition.left,
                          width: roleDropdownPosition.width,
                          zIndex: 999999
                        }}
                        className="overflow-hidden rounded-[18px] border border-[var(--border-color)] bg-[var(--surface-primary)] shadow-2xl"
                      >

                        {roles.map((role) => {
                          const isSelected =
                            String(selectedRoleId) === String(role.role_id);

                          return (
                            <button
                              key={role.role_id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                setSelectedRoleId(String(role.role_id));
                                setRoleDropdownOpen(false);
                              }}
                              className={`w-full px-4 py-3 text-left text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-500/10 text-blue-600'
                                  : 'text-[var(--text-primary)] hover:bg-blue-500/10 hover:text-blue-600'
                              }`}
                            >
                              {role.role_name}
                            </button>
                          );
                        })}

                      </div>,
                      document.body
                    )}

                </div>

                {/* ASSIGNED USERS */}

                <div className="mt-4 flex items-center gap-2 text-xs text-[var(--text-secondary)]">

                  <Users className="w-3.5 h-3.5" />

                  <span>
                    {selectedRole?.user_count ?? 0} users assigned
                  </span>

                </div>

              </section>

              {/* SELECTED ROLE CARD */}

              {selectedRole && (

                <section
                  className={`rounded-2xl overflow-hidden ${
                    isProtectedRole
                      ? 'border border-amber-500/30'
                      : 'panel'
                  }`}
                >

                  {/* ROLE HEADER */}

                  <div
                    className={`px-5 ${
                      isProtectedRole ? 'py-4' : 'py-[30px]'
                    } ${
                      isProtectedRole
                        ? 'bg-amber-500/10'
                        : 'bg-[var(--surface-primary)]'
                    }`}
                  >

                    <div className="flex items-start gap-3">

                      <div
                        className={`p-3 rounded-xl shrink-0 ${
                          isProtectedRole
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-[var(--surface-secondary)] text-[var(--text-primary)]'
                        }`}
                      >

                        {isProtectedRole ? (
                          <Lock className="w-5 h-5" />
                        ) : (
                          <Shield className="w-5 h-5" />
                        )}

                      </div>

                      <div className="min-w-0">

                        <div className="flex items-center gap-2 flex-wrap">

                          <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                            {selectedRole.role_name}
                          </h2>

                          {isProtectedRole && (
                            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-[10px] font-bold">

                              <Lock className="w-3 h-3" />

                              Protected

                            </span>
                          )}

                        </div>

                        <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed">
                          {selectedRole.description}
                        </p>

                      </div>

                    </div>

                  </div>

                  {/* ROLE STATISTICS */}

                  <div className="bg-[var(--surface-primary)] border-t border-[var(--border-color)] grid grid-cols-2">

                    <div className={`border-r border-[var(--border-color)] ${isProtectedRole ? 'p-3' : 'p-4'}`}>

                      <p className="text-[10px] uppercase tracking-wider font-bold text-[var(--text-secondary)]">
                        Assigned Users
                      </p>

                      <p className="text-xl font-extrabold text-[var(--text-primary)] mt-1">
                        {selectedRole.user_count ?? 0}
                      </p>

                    </div>

                    <div className="p-4">

                      <p className="text-[10px] uppercase tracking-wider font-bold text-[var(--text-secondary)]">
                        Permissions
                      </p>

                      <p className="text-xl font-extrabold text-[var(--text-primary)] mt-1">

                        {permissions.filter(
                          (permission) =>
                            permission.can_view ||
                            permission.can_create ||
                            permission.can_delete ||
                            permission.can_approve
                        ).length}

                      </p>

                    </div>

                  </div>

                  {/* PROTECTED NOTICE */}

                  {isProtectedRole && (

                    <div className="px-5 py-3 bg-amber-500/10 border-t border-amber-500/20">

                      <div className="flex items-start gap-2.5">

                        <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />

                        <div>

                          <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
                            Protected System Role
                          </p>

                          <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80 mt-1 leading-relaxed">
                            Admin permissions are predefined and cannot be changed by administrators.
                          </p>

                        </div>

                      </div>

                    </div>

                  )}

                </section>

              )}

            </div>

            {/* RIGHT COLUMN */}

            {isProtectedRole ? (

              <section className="panel rounded-2xl overflow-hidden">

                {/* PERMISSION HEADER */}

                <div className="px-5 py-3 border-b border-[var(--border-color)]">

                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">

                    <div>

                      <div className="flex items-center gap-2">

                        <div className="p-2.5 rounded-xl bg-[#071B38] text-white">
                          <ShieldCheck className="w-5 h-5" />
                        </div>

                        <div>

                          <h2 className="text-lg font-bold text-[var(--text-primary)]">
                            Admin Permissions
                          </h2>

                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            System administrator permissions are predefined.
                          </p>

                        </div>

                      </div>

                    </div>

                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-bold">
                      <Lock className="w-3.5 h-3.5" />
                      Protected
                    </span>

                  </div>

                </div>

                {/* TABLE HEADER */}

                <div className="hidden md:grid grid-cols-[minmax(0,1fr)_90px_90px_90px_90px] gap-3 px-6 py-3 bg-[var(--surface-secondary)] border-b border-[var(--border-color)] text-[10px] uppercase tracking-wider font-bold text-[var(--text-secondary)]">

                  <div>Module</div>
                  <div className="text-center">View</div>
                  <div className="text-center">Create</div>
                  <div className="text-center">Delete</div>
                  <div className="text-center">Approve</div>

                </div>

                {/* PERMISSION ROWS */}

                <div className="divide-y divide-[var(--border-color)]">

                  {permissions.map((permission) => {

                    const Icon = permission.icon || Shield;

                    return (

                      <div
                        key={permission.module_id}
                        className={`px-6 py-2 transition-colors ${
                          permission.module_name === 'User Management'
                            ? 'bg-rose-500/[0.04]'
                            : 'hover:bg-[var(--surface-secondary)]'
                        }`}
                      >

                        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_90px_90px_90px_90px] gap-4 items-center">

                          <div className="flex items-start gap-3">

                            <div className="p-2.5 rounded-xl bg-[var(--surface-secondary)] text-[var(--text-primary)] shrink-0">
                              <Icon className="w-5 h-5" />
                            </div>

                            <div className="min-w-0">

                              <p className="font-bold text-[var(--text-primary)]">
                                {permission.module_name}
                              </p>

                              <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                                {permission.description}
                              </p>

                            </div>

                          </div>

                          <PermissionControl
                            label="View"
                            enabled={getPermissionValue(permission, 'can_view')}
                            disabled
                          />

                          <PermissionControl
                            label="Create"
                            enabled={getPermissionValue(permission, 'can_create')}
                            disabled
                          />

                          <PermissionControl
                            label="Delete"
                            enabled={getPermissionValue(permission, 'can_delete')}
                            disabled
                          />

                          <PermissionControl
                            label="Approve"
                            enabled={getPermissionValue(permission, 'can_approve')}
                            disabled
                          />

                        </div>

                      </div>

                    );

                  })}

                </div>

                {/* PROTECTED NOTICE */}

                <div className="px-6 py-4 border-t border-[var(--border-color)] bg-[var(--surface-secondary)]">

                  <div className="flex items-center gap-2">

                    <Lock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />

                    <div>

                      <p className="text-xs font-bold text-[var(--text-primary)]">
                        Protected System Role
                      </p>

                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        Admin permissions are predefined and cannot be changed by administrators.
                      </p>

                    </div>

                  </div>

                </div>

              </section>

            ) : (

              /* NORMAL ROLE PERMISSION MANAGER */

              <section className="panel rounded-2xl overflow-hidden">

                {/* PERMISSION HEADER */}

                <div className="px-5 py-3 border-b border-[var(--border-color)]">

                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">

                    <div>

                      <div className="flex items-center gap-2">

                        <div className="p-2.5 rounded-xl bg-[#071B38] text-white">
                          <ShieldCheck className="w-5 h-5" />
                        </div>

                        <div>

                          <h2 className="text-lg font-bold text-[var(--text-primary)]">
                            Permission Manager
                          </h2>

                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                            {selectedRole
                              ? `Manage permissions for ${selectedRole.role_name}.`
                              : 'Select a role to manage permissions.'}
                          </p>

                        </div>

                      </div>

                    </div>

                    {/* LEGEND */}

                    <div className="flex items-center gap-2">

                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold">
                        <Check className="w-3.5 h-3.5" />
                        Granted
                      </span>

                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--surface-secondary)] text-[var(--text-secondary)] text-[11px] font-bold">
                        <X className="w-3.5 h-3.5" />
                        Denied
                      </span>

                    </div>

                  </div>

                </div>

                {/* TABLE HEADER */}

                <div className="hidden md:grid grid-cols-[minmax(0,1fr)_90px_90px_90px_90px] gap-3 px-6 py-3 bg-[var(--surface-secondary)] border-b border-[var(--border-color)] text-[10px] uppercase tracking-wider font-bold text-[var(--text-secondary)]">

                  <div>Module</div>
                  <div className="text-center">View</div>
                  <div className="text-center">Create</div>
                  <div className="text-center">Delete</div>
                  <div className="text-center">Approve</div>

                </div>

                {/* PERMISSION CONTENT */}

                {loadingPermissions ? (

                  <div className="py-20 text-center">

                    <div className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                      Loading permissions...
                    </div>

                  </div>

                ) : permissions.length === 0 ? (

                  <div className="py-20 text-center">

                    <Shield className="w-10 h-10 mx-auto text-[var(--text-secondary)]" />

                    <p className="mt-3 text-sm font-semibold text-[var(--text-secondary)]">
                      No permissions found for this role.
                    </p>

                  </div>

                ) : (

                  <div className="divide-y divide-[var(--border-color)]">

                    {permissions.map((permission) => {

                      const Icon = permission.icon || Shield;

                      return (

                        <div
                          key={permission.module_id}
                          className={`px-6 py-2 transition-colors ${
                            permission.module_name === 'User Management'
                              ? 'bg-rose-500/[0.04]'
                              : 'hover:bg-[var(--surface-secondary)]'
                          }`}
                        >

                          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_90px_90px_90px_90px] gap-4 items-center">

                            {/* MODULE */}

                            <div className="flex items-start gap-3">

                              <div className="p-2.5 rounded-xl bg-[var(--surface-secondary)] text-[var(--text-primary)] shrink-0">
                                <Icon className="w-5 h-5" />
                              </div>

                              <div className="min-w-0">

                                <p className="font-bold text-[var(--text-primary)]">
                                  {permission.module_name}
                                </p>

                                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                                  {permission.description}
                                </p>

                                {permission.module_name === 'User Management' && (
                                  <p className="text-[10px] text-rose-500 font-semibold mt-1.5">
                                    Restricted system module
                                  </p>
                                )}

                              </div>

                            </div>

                            {/* PERMISSION CONTROLS */}

                            <PermissionControl
                              label="View"
                              enabled={getPermissionValue(permission, 'can_view')}
                              disabled={false}
                              onClick={() =>
                                togglePermission(permission.module_id, 'can_view')
                              }
                            />

                            <PermissionControl
                              label="Create"
                              enabled={getPermissionValue(permission, 'can_create')}
                              disabled={false}
                              onClick={() =>
                                togglePermission(permission.module_id, 'can_create')
                              }
                            />

                            <PermissionControl
                              label="Delete"
                              enabled={getPermissionValue(permission, 'can_delete')}
                              disabled={false}
                              onClick={() =>
                                togglePermission(permission.module_id, 'can_delete')
                              }
                            />

                            <PermissionControl
                              label="Approve"
                              enabled={getPermissionValue(permission, 'can_approve')}
                              disabled={false}
                              onClick={() =>
                                togglePermission(permission.module_id, 'can_approve')
                              }
                            />

                          </div>

                        </div>

                      );

                    })}

                  </div>

                )}

                {/* ACTION BAR */}

                {selectedRole && (

                  <div className="px-6 py-4 border-t border-[var(--border-color)] bg-[var(--surface-secondary)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">

                    <div>

                      <p className="text-xs font-bold text-[var(--text-primary)]">
                        Permission changes
                      </p>

                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        Changes are not applied until you save.
                      </p>

                    </div>

                    <div className="flex items-center gap-2">

                      <button
                        type="button"
                        onClick={handleReset}
                        disabled={saving || loadingPermissions}
                        className="flex items-center gap-2 h-10 px-4 rounded-[18px] bg-[var(--surface-primary)] text-[var(--text-primary)] border border-transparent dark:border-white/10 shadow-sm text-xs font-bold hover:bg-[var(--surface-hover)] transition-all disabled:opacity-50"
                      >

                        <RotateCcw className="w-3.5 h-3.5" />

                        Reset

                      </button>

                      <button
                        type="button"
                        onClick={handleSave}
                        disabled={saving || loadingPermissions}
                        className="flex items-center gap-2 h-10 px-4 rounded-[18px] bg-[#071B38] text-white text-xs font-bold hover:bg-[#0A264D] transition-all disabled:opacity-50"
                      >

                        <Save className="w-3.5 h-3.5" />

                        {saving ? 'Saving...' : 'Save Permissions'}

                      </button>

                    </div>

                  </div>

                )}

              </section>

            )}

          </div>

        </main>

      </div>

    </div>
  );
};

const PermissionControl = ({
  label,
  enabled,
  disabled,
  onClick
}) => {

  return (

    <div className="flex items-center justify-between md:block">

      <span className="md:hidden text-xs font-bold text-[var(--text-secondary)]">
        {label}
      </span>

      <div className="flex justify-center">

        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-label={`${label} permission`}
          className={`inline-flex items-center justify-center w-9 h-9 rounded-xl transition-all ${
            enabled
              ? 'bg-emerald-500 text-white'
              : 'bg-[var(--surface-secondary)] text-[var(--text-secondary)]'
          } ${
            disabled
              ? 'cursor-not-allowed opacity-80'
              : 'cursor-pointer hover:scale-105'
          }`}
        >

          {enabled ? (
            <Check className="w-4 h-4" />
          ) : (
            <X className="w-4 h-4" />
          )}

        </button>

      </div>

    </div>

  );
};

const CheckCircleIcon = () => (

  <div className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center">

    <Check className="w-3 h-3" />

  </div>

);

export default RoleSettings;
