import { useCallback, useEffect, useState } from 'react';
import api, { getErrorMessage } from '../api/axios';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import ConfirmModal from '../components/ConfirmModal';

const APPROVAL_BADGES = {
  pending: 'bg-warning text-dark',
  approved: 'bg-success',
  rejected: 'bg-danger',
};

// Admin page: approve doctors and manage (activate, deactivate, delete) accounts
function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [pendingDoctors, setPendingDoctors] = useState(0);
  const [filters, setFilters] = useState({ role: '', approval: '', search: '' });
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [busyId, setBusyId] = useState(null); // id of the row currently being updated
  const [userToDelete, setUserToDelete] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/users', { params: filters });
      setUsers(res.data.users);
      setPendingDoctors(res.data.pendingDoctors);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function handleFilterChange(e) {
    setFilters({ ...filters, [e.target.name]: e.target.value });
  }

  function handleSearch(e) {
    e.preventDefault();
    setFilters({ ...filters, search: searchText });
  }

  function clearFilters() {
    setSearchText('');
    setFilters({ role: '', approval: '', search: '' });
  }

  // Replaces one row in the table with the updated user from the server
  function replaceUser(updated) {
    setUsers((current) => current.map((u) => (u._id === updated._id ? updated : u)));
  }

  async function changeApproval(doctor, status) {
    setBusyId(doctor._id);
    setAlert(null);
    try {
      const res = await api.patch(`/admin/doctors/${doctor._id}/approval`, { status });
      replaceUser(res.data.user);
      setPendingDoctors((count) => {
        const wasPending = doctor.doctorProfile.approvalStatus === 'pending';
        return wasPending ? count - 1 : count;
      });
      setAlert({ type: 'success', message: res.data.message });
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  async function toggleActive(user) {
    setBusyId(user._id);
    setAlert(null);
    try {
      const res = await api.patch(`/admin/users/${user._id}/status`, { isActive: !user.isActive });
      replaceUser(res.data.user);
      setAlert({ type: 'success', message: res.data.message });
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelete() {
    const user = userToDelete;
    setBusyId(user._id);
    try {
      const res = await api.delete(`/admin/users/${user._id}`);
      setUsers((current) => current.filter((u) => u._id !== user._id));
      if (user.role === 'doctor' && user.doctorProfile?.approvalStatus === 'pending') {
        setPendingDoctors((count) => count - 1);
      }
      setAlert({ type: 'success', message: res.data.message });
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusyId(null);
      setUserToDelete(null);
    }
  }

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-0">Manage Users</h1>
          <p className="text-secondary mb-0">Approve doctors and manage user accounts.</p>
        </div>
        {pendingDoctors > 0 && (
          <button
            type="button"
            className="btn btn-warning"
            onClick={() => setFilters({ ...filters, role: 'doctor', approval: 'pending' })}
          >
            <i className="bi bi-hourglass-split me-1" aria-hidden="true"></i>
            {pendingDoctors} doctor{pendingDoctors > 1 ? 's' : ''} waiting for approval
          </button>
        )}
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      {/* Filters */}
      <div className="card hp-card mb-4">
        <div className="card-body">
          <form className="row g-2 align-items-end" onSubmit={handleSearch}>
            <div className="col-md-3">
              <label htmlFor="filter-role" className="form-label small fw-medium">
                Role
              </label>
              <select id="filter-role" name="role" className="form-select" value={filters.role} onChange={handleFilterChange}>
                <option value="">All roles</option>
                <option value="user">Users</option>
                <option value="doctor">Doctors</option>
              </select>
            </div>
            <div className="col-md-3">
              <label htmlFor="filter-approval" className="form-label small fw-medium">
                Doctor approval
              </label>
              <select
                id="filter-approval"
                name="approval"
                className="form-select"
                value={filters.approval}
                onChange={handleFilterChange}
              >
                <option value="">Any</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div className="col-md-4">
              <label htmlFor="filter-search" className="form-label small fw-medium">
                Search by name or email
              </label>
              <input
                id="filter-search"
                type="search"
                className="form-control"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
            <div className="col-md-2 d-flex gap-2">
              <button type="submit" className="btn btn-primary flex-fill">
                <i className="bi bi-search" aria-hidden="true"></i>
                <span className="visually-hidden">Search</span>
              </button>
              <button type="button" className="btn btn-outline-secondary flex-fill" onClick={clearFilters}>
                Clear
              </button>
            </div>
          </form>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner text="Loading accounts..." />
      ) : users.length === 0 ? (
        <div className="text-center text-secondary py-5">
          <i className="bi bi-people fs-1 d-block mb-2" aria-hidden="true"></i>
          No accounts match these filters.
        </div>
      ) : (
        <div className="card hp-card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <caption className="px-3">{users.length} account(s) found</caption>
              <thead className="table-light">
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Details</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-end">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const approval = u.doctorProfile?.approvalStatus;
                  const busy = busyId === u._id;
                  return (
                    <tr key={u._id}>
                      <td className="fw-semibold">{u.name}</td>
                      <td>{u.email}</td>
                      <td className="text-capitalize">{u.role}</td>
                      <td className="small">
                        {u.role === 'doctor' ? (
                          <>
                            {u.doctorProfile.specialization}, {u.doctorProfile.qualification}
                            <br />
                            <span className={`badge ${APPROVAL_BADGES[approval]} text-capitalize`}>{approval}</span>
                          </>
                        ) : (
                          `${u.age} yrs, ${u.gender}`
                        )}
                      </td>
                      <td>
                        <span className={`badge ${u.isActive ? 'bg-success' : 'bg-secondary'}`}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="text-end">
                        <div className="d-inline-flex flex-wrap justify-content-end gap-1">
                          {u.role === 'doctor' && approval !== 'approved' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-success"
                              disabled={busy}
                              onClick={() => changeApproval(u, 'approved')}
                            >
                              <i className="bi bi-check-lg me-1" aria-hidden="true"></i>Approve
                            </button>
                          )}
                          {u.role === 'doctor' && approval !== 'rejected' && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              disabled={busy}
                              onClick={() => changeApproval(u, 'rejected')}
                            >
                              <i className="bi bi-x-lg me-1" aria-hidden="true"></i>Reject
                            </button>
                          )}
                          <button
                            type="button"
                            className={`btn btn-sm ${u.isActive ? 'btn-outline-secondary' : 'btn-outline-primary'}`}
                            disabled={busy}
                            onClick={() => toggleActive(u)}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            disabled={busy}
                            onClick={() => setUserToDelete(u)}
                            aria-label={`Delete ${u.name}`}
                          >
                            <i className="bi bi-trash" aria-hidden="true"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        show={Boolean(userToDelete)}
        title="Delete account"
        message={
          userToDelete && (
            <>
              Are you sure you want to permanently delete <strong>{userToDelete.name}</strong> ({userToDelete.email})?
              This cannot be undone.
            </>
          )
        }
        confirmText="Delete account"
        busy={Boolean(busyId)}
        onConfirm={confirmDelete}
        onCancel={() => setUserToDelete(null)}
      />
    </>
  );
}

export default AdminUsers;
