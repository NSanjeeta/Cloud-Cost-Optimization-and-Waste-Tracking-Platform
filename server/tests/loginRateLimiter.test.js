const { createLoginRateLimiter } = require("../src/middleware/loginRateLimiter");

function invokeLimiter(middleware, ip = "192.0.2.1") {
  const req = { ip };
  const res = {
    set: jest.fn().mockReturnThis(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis()
  };
  const next = jest.fn();

  middleware(req, res, next);
  return { res, next };
}

describe("login rate limiter", () => {
  test("returns 429 with Retry-After when the attempt limit is exceeded", () => {
    const limiter = createLoginRateLimiter({ limit: 2, windowMs: 60000 });

    expect(invokeLimiter(limiter).next).toHaveBeenCalledTimes(1);
    expect(invokeLimiter(limiter).next).toHaveBeenCalledTimes(1);
    const blocked = invokeLimiter(limiter);

    expect(blocked.next).not.toHaveBeenCalled();
    expect(blocked.res.status).toHaveBeenCalledWith(429);
    expect(blocked.res.set).toHaveBeenCalledWith("Retry-After", "60");
    expect(blocked.res.json).toHaveBeenCalledWith({
      message: "Too many login attempts. Try again later."
    });
  });

  test("tracks clients separately and resets expired windows", () => {
    let timestamp = 1000;
    const limiter = createLoginRateLimiter({
      limit: 1,
      windowMs: 1000,
      now: () => timestamp
    });

    invokeLimiter(limiter, "192.0.2.1");
    expect(invokeLimiter(limiter, "192.0.2.2").next).toHaveBeenCalled();
    expect(invokeLimiter(limiter, "192.0.2.1").res.status).toHaveBeenCalledWith(429);

    timestamp = 2000;
    expect(invokeLimiter(limiter, "192.0.2.1").next).toHaveBeenCalled();
  });
});
