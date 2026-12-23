/** Survey form inside the blog article page (/survey-<slug>). post.js calls BlogSurvey.render(). */
(function () {
  var root;
  var completedSlugs = [];

  window.BlogSurvey = { render: render };

  /** Returns false when there is no such survey, so post.js shows its not-found message. */
  function render(target, slug) {
    var survey = window.SURVEYS_CATALOG && window.SURVEYS_CATALOG.get(slug);
    if (!survey) return false;
    root = target;
    document.title = survey.title + ' – Strongman AI Survey';
    loadCompletedSlugs().then(function () {
      if (hasSubmitted(slug)) renderThanks(false);
      else renderSurvey(survey);
    });
    return true;
  }

  function loadCompletedSlugs() {
    completedSlugs = [];
    if (window.isLoggedIn && window.isLoggedIn() && window.getCurrentUser && window.apiGet) {
      var u = window.getCurrentUser();
      if (u && u.id != null) {
        return window
          .apiGet('/users/' + u.id + '/survey-completions')
          .then(function (res) {
            if (!res.ok) return;
            return res.json();
          })
          .then(function (body) {
            if (body && Array.isArray(body.slugs)) completedSlugs = body.slugs;
          })
          .catch(function () {});
      }
    }
    return Promise.resolve();
  }

  function hasSubmitted(surveySlug) {
    if (completedSlugs.indexOf(surveySlug) >= 0) return true;
    try {
      return window.localStorage.getItem('strongman_survey_' + surveySlug) === '1';
    } catch (e) {
      return false;
    }
  }

  function markSubmitted(surveySlug) {
    try {
      window.localStorage.setItem('strongman_survey_' + surveySlug, '1');
    } catch (e) {}
    if (completedSlugs.indexOf(surveySlug) < 0) completedSlugs.push(surveySlug);
  }

  function collectAnswers(form, data) {
    var answers = {};
    (data.questions || []).forEach(function (question) {
      var el = form.elements[question.id];
      if (!el) return;
      answers[question.id] = String(el.value || '').trim();
    });
    return answers;
  }

  function submitAnswers(data, answers) {
    if (!window.apiPost) return Promise.resolve(false);
    return window
      .apiPost('/surveys/responses', {
        surveySlug: data.slug,
        answers: answers,
      })
      .then(function (res) {
        return res.ok;
      })
      .catch(function () {
        return false;
      });
  }

  function renderThanks(justSubmitted) {
    var message = justSubmitted
      ? 'Thanks — your responses were saved. We review every submission when planning what to build next.'
      : 'You already completed this survey. Thanks again — your input helps us prioritize the right work.';

    root.innerHTML =
      '<div class="survey-thanks">' +
      '<div class="survey-thanks-icon" aria-hidden="true">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">' +
      '<path d="M20 6L9 17l-5-5"/>' +
      '</svg></div>' +
      '<h1 class="survey-thanks-title">Thank you</h1>' +
      '<p class="survey-thanks-text">' +
      escapeHtml(message) +
      '</p>' +
      '<a href="/#surveys" class="survey-thanks-link">Browse more surveys</a>' +
      '</div>';
  }

  function renderSurvey(data) {
    var html =
      '<a href="/#surveys" class="blog-article-back">' +
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">' +
      '<path d="M19 12H5M12 19l-7-7 7-7"/>' +
      '</svg>All surveys</a>' +
      '<article class="blog-article">' +
      '<div class="blog-feature-meta">' +
      '<span class="blog-kicker">' +
      escapeHtml(data.eyebrow || 'Survey') +
      '</span>' +
      '<span class="blog-meta-sep" aria-hidden="true"></span>' +
      '<time class="blog-meta-text" datetime="' +
      escapeHtml(toIsoDate(data.date)) +
      '">' +
      escapeHtml(data.date) +
      '</time>' +
      '</div>' +
      '<h1 class="blog-article-title">' +
      escapeHtml(data.title) +
      '</h1>' +
      '<p class="blog-article-summary">' +
      escapeHtml(data.summary) +
      '</p>' +
      '<hr class="blog-article-divider" />' +
      '<form class="survey-form" id="survey-form" novalidate>';

    data.questions.forEach(function (question) {
      html += renderField(question);
    });

    html +=
      '<p class="survey-error" id="survey-form-error" role="alert" hidden></p>' +
      '<div class="survey-form-actions">' +
      '<button type="submit" class="survey-submit" id="survey-submit-btn">Submit responses</button>' +
      '<p class="survey-form-note">Responses are saved to your account when signed in, or submitted anonymously otherwise.</p>' +
      '</div></form></article>';

    root.innerHTML = html;

    var form = document.getElementById('survey-form');
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!validateForm(form, data)) return;
      var answers = collectAnswers(form, data);
      var submitBtn = document.getElementById('survey-submit-btn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting…';
      }
      submitAnswers(data, answers).then(function (ok) {
        if (ok) {
          markSubmitted(data.slug);
          renderThanks(true);
          return;
        }
        var errorEl = document.getElementById('survey-form-error');
        errorEl.hidden = false;
        errorEl.textContent = 'Your answers were not sent. Check your connection and try again.';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit responses';
      });
    });
  }

  function renderField(question) {
    var requiredMark = question.required ? '<span class="survey-required" aria-hidden="true">*</span>' : '';
    var requiredAttr = question.required ? ' required' : '';
    var field =
      '<div class="survey-field">' +
      '<label for="' +
      escapeHtml(question.id) +
      '">' +
      escapeHtml(question.label) +
      requiredMark +
      '</label>';

    if (question.type === 'textarea') {
      field +=
        '<textarea class="survey-textarea" id="' +
        escapeHtml(question.id) +
        '" name="' +
        escapeHtml(question.id) +
        '" rows="4"' +
        (question.placeholder ? ' placeholder="' + escapeHtml(question.placeholder) + '"' : '') +
        requiredAttr +
        '></textarea>';
    } else if (question.type === 'select') {
      field +=
        '<select class="survey-select" id="' +
        escapeHtml(question.id) +
        '" name="' +
        escapeHtml(question.id) +
        '"' +
        requiredAttr +
        '>' +
        '<option value="" disabled selected>Select an option</option>';
      (question.options || []).forEach(function (option) {
        field += '<option value="' + escapeHtml(option) + '">' + escapeHtml(option) + '</option>';
      });
      field += '</select>';
    } else {
      field +=
        '<input class="survey-input" type="text" id="' +
        escapeHtml(question.id) +
        '" name="' +
        escapeHtml(question.id) +
        '"' +
        (question.placeholder ? ' placeholder="' + escapeHtml(question.placeholder) + '"' : '') +
        requiredAttr +
        '>';
    }

    field += '</div>';
    return field;
  }

  function validateForm(form, data) {
    var errorEl = document.getElementById('survey-form-error');
    if (!form.checkValidity()) {
      if (errorEl) {
        errorEl.hidden = false;
        errorEl.textContent = 'Please complete all required questions before submitting.';
      }
      form.reportValidity();
      return false;
    }

    if (errorEl) errorEl.hidden = true;
    return true;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toIsoDate(displayDate) {
    var parsed = Date.parse(displayDate);
    if (Number.isNaN(parsed)) return '';
    return new Date(parsed).toISOString().slice(0, 10);
  }
})();
