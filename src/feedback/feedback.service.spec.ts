import { FeedbackService } from './feedback.service';

jest.mock('../users/entities/users.entity', () => ({
  Users: class Users {},
}));

describe('FeedbackService', () => {
  it("lists only the logged in customer's feedback, one page at a time", async () => {
    const feedbackRepo = {
      findAndCount: jest.fn().mockResolvedValue([[{ id: 'feedback-id' }], 11]),
    };
    const service = new FeedbackService(
      feedbackRepo as never,
      {} as never,
      {} as never,
    );

    const result = await service.findForCustomer('customer-id', {
      page: 2,
      limit: 10,
    });

    expect(feedbackRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customer: { id: 'customer-id' } },
        skip: 10,
        take: 10,
      }),
    );
    expect(result).toMatchObject({ meta: { total: 11, page: 2 } });
  });
});
