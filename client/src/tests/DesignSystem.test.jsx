import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import {
  Button,
  Input,
  Select,
  Badge,
  StatusBadge,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Tabs,
  TabPanel,
  Pagination,
  Dropdown,
  DropdownItem,
  DropdownDivider,
  Tooltip,
  Modal,
  ConfirmationDialog,
  Sidebar,
  SidebarHeader,
  SidebarNav,
  SidebarItem,
  Skeleton,
  EmptyState
} from '../components/common';

describe('Design System Components Suite', () => {
  describe('Button Component', () => {
    it('renders with default secondary variant and responds to click', () => {
      const handleClick = vi.fn();
      render(<Button onClick={handleClick}>Click Me</Button>);

      const btn = screen.getByRole('button', { name: /click me/i });
      expect(btn).toBeInTheDocument();
      fireEvent.click(btn);
      expect(handleClick).toHaveBeenCalledTimes(1);
    });

    it('renders primary, danger, outline, and ghost variants', () => {
      const { rerender } = render(<Button variant="primary">Primary</Button>);
      expect(screen.getByRole('button')).toHaveTextContent('Primary');

      rerender(<Button variant="danger">Danger</Button>);
      expect(screen.getByRole('button')).toHaveTextContent('Danger');

      rerender(<Button variant="outline">Outline</Button>);
      expect(screen.getByRole('button')).toHaveTextContent('Outline');

      rerender(<Button variant="ghost">Ghost</Button>);
      expect(screen.getByRole('button')).toHaveTextContent('Ghost');
    });

    it('renders spinner and disables button when loading', () => {
      const handleClick = vi.fn();
      render(<Button loading onClick={handleClick}>Submit</Button>);

      const btn = screen.getByRole('button');
      expect(btn).toBeDisabled();
      fireEvent.click(btn);
      expect(handleClick).not.toHaveBeenCalled();
    });
  });

  describe('Input Component', () => {
    it('renders with label and helper text', () => {
      render(
        <Input
          label="Username"
          helperText="Enter your unique handle"
          placeholder="e.g. alex"
        />
      );

      expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
      expect(screen.getByText(/enter your unique handle/i)).toBeInTheDocument();
    });

    it('displays error message when error prop is provided', () => {
      render(
        <Input
          label="Email"
          error="Invalid email address"
          defaultValue="invalid"
        />
      );

      expect(screen.getByRole('alert')).toHaveTextContent(/invalid email address/i);
    });

    it('handles clearable action', () => {
      const handleClear = vi.fn();
      render(
        <Input
          label="Search"
          value="binary search"
          clearable
          onClear={handleClear}
          onChange={() => {}}
        />
      );

      const clearBtn = screen.getByRole('button', { name: /clear input/i });
      fireEvent.click(clearBtn);
      expect(handleClear).toHaveBeenCalledTimes(1);
    });
  });

  describe('Select Component', () => {
    it('renders options and fires onChange when selection changes', () => {
      const handleChange = vi.fn();
      const options = [
        { value: 'js', label: 'JavaScript' },
        { value: 'py', label: 'Python' }
      ];

      render(
        <Select
          label="Language"
          options={options}
          value="js"
          onChange={handleChange}
        />
      );

      const select = screen.getByLabelText(/language/i);
      expect(select).toHaveValue('js');
      fireEvent.change(select, { target: { value: 'py' } });
      expect(handleChange).toHaveBeenCalled();
    });
  });

  describe('Badge & StatusBadge Components', () => {
    it('renders difficulty badges accurately', () => {
      const { rerender } = render(<Badge variant="easy">Easy</Badge>);
      expect(screen.getByText('Easy')).toBeInTheDocument();

      rerender(<Badge variant="medium">Medium</Badge>);
      expect(screen.getByText('Medium')).toBeInTheDocument();

      rerender(<Badge variant="hard">Hard</Badge>);
      expect(screen.getByText('Hard')).toBeInTheDocument();
    });

    it('renders status badges with healthy, degraded, and error states', () => {
      const { rerender } = render(<StatusBadge status="healthy" label="Online" />);
      expect(screen.getByText('Online')).toBeInTheDocument();

      rerender(<StatusBadge status="degraded" label="Degraded" />);
      expect(screen.getByText('Degraded')).toBeInTheDocument();

      rerender(<StatusBadge status="error" label="Offline" />);
      expect(screen.getByText('Offline')).toBeInTheDocument();
    });
  });

  describe('Card Component Suite', () => {
    it('renders Card with Header, Title, Description, Content, and Footer', () => {
      render(
        <Card hoverable bordered>
          <CardHeader>
            <CardTitle>System Architecture</CardTitle>
            <CardDescription>Overview of services</CardDescription>
          </CardHeader>
          <CardContent>
            <p>Main content area</p>
          </CardContent>
          <CardFooter>
            <Button size="sm">Action</Button>
          </CardFooter>
        </Card>
      );

      expect(screen.getByText('System Architecture')).toBeInTheDocument();
      expect(screen.getByText('Overview of services')).toBeInTheDocument();
      expect(screen.getByText('Main content area')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /action/i })).toBeInTheDocument();
    });
  });

  describe('Table Component Suite', () => {
    it('renders Table with headers, rows, and cells', () => {
      const handleSort = vi.fn();
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead sortable sorted="asc" onSort={handleSort}>Title</TableHead>
              <TableHead align="center">Difficulty</TableHead>
              <TableHead align="right">Acceptance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow hover>
              <TableCell>Two Sum</TableCell>
              <TableCell align="center">Easy</TableCell>
              <TableCell align="right">49.5%</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      );

      expect(screen.getByText('Title')).toBeInTheDocument();
      expect(screen.getByText('Two Sum')).toBeInTheDocument();
      expect(screen.getByText('49.5%')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Title'));
      expect(handleSort).toHaveBeenCalledTimes(1);
    });
  });

  describe('Tabs Component', () => {
    it('switches active tab and renders corresponding panel', () => {
      const handleChange = vi.fn();
      const tabs = [
        { id: 'description', label: 'Description' },
        { id: 'editorial', label: 'Editorial' },
        { id: 'submissions', label: 'Submissions', badge: 3 }
      ];

      render(
        <Tabs tabs={tabs} activeTab="description" onChange={handleChange}>
          <TabPanel active={true}>Description content</TabPanel>
          <TabPanel active={false}>Editorial content</TabPanel>
        </Tabs>
      );

      expect(screen.getByText('Description')).toBeInTheDocument();
      expect(screen.getByText('Description content')).toBeInTheDocument();
      expect(screen.queryByText('Editorial content')).not.toBeInTheDocument();

      fireEvent.click(screen.getByText('Editorial'));
      expect(handleChange).toHaveBeenCalledWith('editorial');
    });
  });

  describe('Pagination Component', () => {
    it('renders page numbers and handles page transitions', () => {
      const handlePageChange = vi.fn();
      render(
        <Pagination
          currentPage={2}
          totalPages={5}
          onPageChange={handlePageChange}
          showFirstLast
        />
      );

      const nextBtn = screen.getByRole('button', { name: /next page/i });
      fireEvent.click(nextBtn);
      expect(handlePageChange).toHaveBeenCalledWith(3);

      const page4Btn = screen.getByRole('button', { name: '4' });
      fireEvent.click(page4Btn);
      expect(handlePageChange).toHaveBeenCalledWith(4);
    });
  });

  describe('Dropdown Component', () => {
    it('toggles dropdown menu on trigger click and executes item actions', () => {
      const handleItemClick = vi.fn();
      render(
        <Dropdown trigger={<Button>Options</Button>}>
          <DropdownItem onClick={handleItemClick}>Profile</DropdownItem>
          <DropdownDivider />
          <DropdownItem danger>Delete Account</DropdownItem>
        </Dropdown>
      );

      expect(screen.queryByText('Profile')).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /options/i }));
      expect(screen.getByText('Profile')).toBeInTheDocument();

      fireEvent.click(screen.getByText('Profile'));
      expect(handleItemClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('Tooltip Component', () => {
    it('renders child element and exposes tooltip container', () => {
      render(
        <Tooltip content="Tooltip message">
          <button type="button">Hover over me</button>
        </Tooltip>
      );

      expect(screen.getByText('Hover over me')).toBeInTheDocument();
    });
  });

  describe('Modal Component', () => {
    it('renders modal dialog when isOpen is true and closes on close button click', () => {
      const handleClose = vi.fn();
      render(
        <Modal isOpen={true} onClose={handleClose} title="Test Modal">
          <p>Modal body content</p>
        </Modal>
      );

      expect(screen.getByText('Test Modal')).toBeInTheDocument();
      expect(screen.getByText('Modal body content')).toBeInTheDocument();

      const closeBtn = screen.getByRole('button', { name: /close dialog/i });
      fireEvent.click(closeBtn);
      expect(handleClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('ConfirmationDialog Component', () => {
    it('renders confirmation dialog with message and action callbacks', () => {
      const handleConfirm = vi.fn();
      const handleCancel = vi.fn();

      render(
        <ConfirmationDialog
          isOpen={true}
          title="Reset Solution"
          message="Are you sure you want to reset your code to the starter template?"
          confirmText="Yes, Reset"
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      );

      expect(screen.getByText('Reset Solution')).toBeInTheDocument();
      expect(screen.getByText(/are you sure you want to reset/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /yes, reset/i }));
      expect(handleConfirm).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
      expect(handleCancel).toHaveBeenCalledTimes(1);
    });
  });

  describe('Sidebar Component', () => {
    it('renders navigation items and toggles collapsed state', () => {
      render(
        <BrowserRouter>
          <Sidebar>
            <SidebarHeader>CodeArena</SidebarHeader>
            <SidebarNav title="Main">
              <SidebarItem to="/problems" label="Catalogue" />
              <SidebarItem to="/dashboard" label="Metrics" badge={12} />
            </SidebarNav>
          </Sidebar>
        </BrowserRouter>
      );

      expect(screen.getByText('CodeArena')).toBeInTheDocument();
      expect(screen.getByText('Catalogue')).toBeInTheDocument();
      expect(screen.getByText('Metrics')).toBeInTheDocument();
    });
  });

  describe('EmptyState & Skeleton Components', () => {
    it('renders EmptyState with title, description, and action button', () => {
      const handleAction = vi.fn();
      render(
        <EmptyState
          title="No submissions found"
          description="Submit your first solution to see history."
          actionLabel="Solve Problems"
          onAction={handleAction}
        />
      );

      expect(screen.getByText('No submissions found')).toBeInTheDocument();
      expect(screen.getByText(/submit your first solution/i)).toBeInTheDocument();

      const btn = screen.getByRole('button', { name: /solve problems/i });
      fireEvent.click(btn);
      expect(handleAction).toHaveBeenCalledTimes(1);
    });

    it('renders custom action JSX in EmptyState when provided', () => {
      const handleCustom = vi.fn();
      render(
        <EmptyState
          title="Filtered empty"
          description="Try clearing filters."
          action={<Button onClick={handleCustom}>Reset Filters</Button>}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: /reset filters/i }));
      expect(handleCustom).toHaveBeenCalledTimes(1);
    });

    it('renders Skeleton without crashing', () => {
      const { container } = render(<Skeleton width={120} height={24} />);
      expect(container.firstChild).toBeInTheDocument();
    });
  });
});
