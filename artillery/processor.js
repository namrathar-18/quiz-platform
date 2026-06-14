module.exports = {
  beforeRequest: (requestParams, context, ee, next) => {
    if (!process.env.SESSION_ID) {
      console.warn('Set SESSION_ID env var to a live game session before running load test');
    }
    return next();
  },
};
