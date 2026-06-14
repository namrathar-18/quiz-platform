import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/authStore';

const emptyQuestion = () => ({
  text: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  timeLimitSeconds: 20,
  points: 1000,
});

export default function QuizEditorPage() {
  const { id } = useParams();
  const isNew = id === 'new';
  const { token } = useAuthStore();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isNew) return;
    api.getQuizzes(token).then((quizzes) => {
      const quiz = quizzes.find((q) => q._id === id);
      if (quiz) {
        setTitle(quiz.title);
        setQuestions(quiz.questions);
      }
    }).finally(() => setLoading(false));
  }, [id, isNew, token]);

  const updateQuestion = (idx, field, value) => {
    setQuestions((qs) => qs.map((q, i) => (i === idx ? { ...q, [field]: value } : q)));
  };

  const updateOption = (qIdx, oIdx, value) => {
    setQuestions((qs) =>
      qs.map((q, i) =>
        i === qIdx ? { ...q, options: q.options.map((o, j) => (j === oIdx ? value : o)) } : q
      )
    );
  };

  const handleSave = async () => {
    setError('');
    setSaving(true);
    try {
      if (isNew) {
        await api.createQuiz(token, { title, questions });
      } else {
        await api.updateQuiz(token, id, { title, questions });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Layout><div className="text-white">Loading...</div></Layout>;

  return (
    <Layout>
      <div className="bg-white rounded-2xl shadow-xl p-6">
        <h1 className="text-2xl font-bold mb-6">{isNew ? 'New Quiz' : 'Edit Quiz'}</h1>
        {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm">{error}</div>}

        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Quiz title"
          className="w-full border border-gray-300 rounded-lg px-4 py-3 mb-6 text-lg font-medium focus:ring-2 focus:ring-brand-500 outline-none"
        />

        <div className="space-y-6">
          {questions.map((q, qi) => (
            <div key={qi} className="border border-gray-200 rounded-xl p-4">
              <div className="flex justify-between items-center mb-3">
                <span className="font-semibold text-gray-700">Question {qi + 1}</span>
                {questions.length > 1 && (
                  <button
                    onClick={() => setQuestions((qs) => qs.filter((_, i) => i !== qi))}
                    className="text-red-500 text-sm hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                value={q.text}
                onChange={(e) => updateQuestion(qi, 'text', e.target.value)}
                placeholder="Question text"
                className="w-full border border-gray-300 rounded-lg px-3 py-2 mb-3 focus:ring-2 focus:ring-brand-500 outline-none"
              />
              <div className="grid grid-cols-2 gap-2 mb-3">
                {q.options.map((opt, oi) => (
                  <div key={oi} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${qi}`}
                      checked={q.correctIndex === oi}
                      onChange={() => updateQuestion(qi, 'correctIndex', oi)}
                    />
                    <input
                      value={opt}
                      onChange={(e) => updateOption(qi, oi, e.target.value)}
                      placeholder={`Option ${oi + 1}`}
                      className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 outline-none"
                    />
                  </div>
                ))}
              </div>
              <div className="flex gap-4 text-sm">
                <label className="flex items-center gap-2">
                  Time (s):
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={q.timeLimitSeconds}
                    onChange={(e) => updateQuestion(qi, 'timeLimitSeconds', +e.target.value)}
                    className="w-16 border border-gray-300 rounded px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-2">
                  Points:
                  <input
                    type="number"
                    min={100}
                    value={q.points}
                    onChange={(e) => updateQuestion(qi, 'points', +e.target.value)}
                    className="w-20 border border-gray-300 rounded px-2 py-1"
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={() => setQuestions((qs) => [...qs, emptyQuestion()])}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            + Add Question
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-lg font-medium disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Quiz'}
          </button>
        </div>
      </div>
    </Layout>
  );
}
