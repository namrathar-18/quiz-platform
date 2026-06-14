import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/authStore';

export default function DashboardPage() {
  const { token } = useAuthStore();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(null);

  useEffect(() => {
    api.getQuizzes(token).then(setQuizzes).catch(console.error).finally(() => setLoading(false));
  }, [token]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this quiz?')) return;
    await api.deleteQuiz(token, id);
    setQuizzes((q) => q.filter((x) => x._id !== id));
  };

  const handleStartSession = async (quizId) => {
    setStarting(quizId);
    try {
      const session = await api.createSession(token, quizId);
      navigate(`/host/${session.sessionId}`, {
        state: { joinCode: session.joinCode, quizTitle: session.quizTitle },
      });
    } catch (err) {
      alert(err.message);
    } finally {
      setStarting(null);
    }
  };

  return (
    <Layout>
      <div className="bg-white rounded-2xl shadow-xl p-6">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-gray-900">My Quizzes</h1>
          <Link
            to="/quiz/new"
            className="bg-brand-600 hover:bg-brand-700 text-white px-4 py-2 rounded-lg font-medium transition"
          >
            + New Quiz
          </Link>
        </div>

        {loading ? (
          <p className="text-gray-500">Loading...</p>
        ) : quizzes.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <p className="text-lg mb-2">No quizzes yet</p>
            <Link to="/quiz/new" className="text-brand-600 hover:underline">
              Create your first quiz
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {quizzes.map((quiz) => (
              <div
                key={quiz._id}
                className="flex items-center justify-between p-4 border border-gray-200 rounded-xl hover:border-brand-300 transition"
              >
                <div>
                  <h3 className="font-semibold text-gray-900">{quiz.title}</h3>
                  <p className="text-sm text-gray-500">{quiz.questions.length} questions</p>
                </div>
                <div className="flex gap-2">
                  <Link
                    to={`/quiz/${quiz._id}`}
                    className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    Edit
                  </Link>
                  <button
                    onClick={() => handleStartSession(quiz._id)}
                    disabled={starting === quiz._id}
                    className="px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white rounded-lg disabled:opacity-50"
                  >
                    {starting === quiz._id ? 'Starting...' : 'Host Game'}
                  </button>
                  <button
                    onClick={() => handleDelete(quiz._id)}
                    className="px-3 py-1.5 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
